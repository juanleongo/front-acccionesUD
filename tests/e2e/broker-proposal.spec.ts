import { expect, test } from '@playwright/test';
import { accountFixture } from '../fixtures/account';

for (const locale of ['es', 'en'] as const)
  for (const theme of ['light', 'dark'] as const) {
    test(`propuesta por empresa o ticker y monto USD ${locale}/${theme}`, async ({
      page,
    }, info) => {
      const es = locale === 'es';
      const user = accountFixture(['broker', 'investor']);
      const clientId = '00000000-0000-4000-8000-000000000020';
      const instant = '2026-11-30T15:00:00Z';
      const asset = {
        symbol: 'NVDA',
        name: 'NVIDIA Corporation',
        exchange: 'NASDAQ',
      };
      const apple = { symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ' };
      const posts: unknown[] = [];
      const paths: string[] = [];
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(
        ({ locale, theme }) => {
          localStorage.setItem('acciones_ud_locale', locale);
          localStorage.setItem('acciones_ud_theme', theme);
        },
        { locale, theme },
      );
      const proposal = {
        id: 'new-proposal',
        link_id: 'link-client',
        status: 'sent',
        status_reason: null,
        current_version: 1,
        accepted_version: null,
        order_id: null,
        failure_code: null,
        broker: { id: user.user_id, name: 'Ana Pérez' },
        investor: { id: clientId, name: 'Cliente Uno' },
        created_at: instant,
        updated_at: instant,
        expires_at: '2026-12-30T15:00:00Z',
        symbol: 'NVDA',
        side: 'buy',
        qty: '0.5',
        type: 'limit',
        estimated_cost: '102',
      };
      await page.route('**/api/**', async (route) => {
        const url = new URL(route.request().url()),
          path = url.pathname;
        paths.push(path);
        let data: unknown;
        if (path === '/api/v1/users/me') data = user;
        else if (path === '/api/v1/broker/clients')
          data = [
            {
              investor_id: clientId,
              name: 'Cliente Uno',
              link_id: 'link-client',
              since: instant,
              trading_authorized: false,
              order_review_enabled: false,
            },
          ];
        else if (
          path === '/api/v1/broker/link-requests' ||
          path === '/api/v1/broker/order-reviews'
        )
          data = [];
        else if (path === '/api/v1/instruments/search') {
          const q = (url.searchParams.get('q') ?? '').toLowerCase();
          const list =
            q === 'a'
              ? [apple]
              : q === 'aapl' || q.includes('apple')
                ? [apple]
                : q.includes('nvid') || q === 'nvda'
                  ? [asset]
                  : [];
          data = { results: list, total: list.length, page_size: 10, page: 1 };
        } else if (/^\/api\/v1\/instruments\/(NVDA|AAPL)$/.test(path))
          data = {
            symbol: path.split('/').at(-1),
            name: path.endsWith('NVDA') ? asset.name : apple.name,
            exchange: 'NASDAQ',
            tradable: true,
            fractionable: path.endsWith('NVDA'),
          };
        else if (path.endsWith('/quote'))
          data = {
            symbol: path.split('/').at(-2),
            last_trade_price: '200',
            bid_price: '199',
            ask_price: '201',
            updated_at: instant,
            as_of: instant,
            currency: 'USD',
            source: 'alpaca',
            is_delayed: false,
            is_stale: false,
          };
        else if (
          path === '/api/v1/broker/proposals' &&
          route.request().method() === 'POST'
        ) {
          posts.push(route.request().postDataJSON());
          data = {
            ...proposal,
            versions: [
              {
                ...proposal,
                version: 1,
                limit_price: '200.00',
                reference_price: '200',
              },
            ],
            decisions: [],
          };
        } else if (path === '/api/v1/broker/proposals')
          data = { items: posts.length ? [proposal] : [], next_cursor: null };
        else if (path === '/api/v1/broker/proposals/new-proposal')
          data = {
            ...proposal,
            versions: [
              {
                ...proposal,
                version: 1,
                limit_price: '200.00',
                reference_price: '200',
              },
            ],
            decisions: [],
          };
        else if (path.endsWith('/messages'))
          data = { items: [], next_cursor: null };
        else
          return route.fulfill({
            status: 503,
            json: { code: 'TEST_UNAVAILABLE' },
          });
        return route.fulfill({ json: data });
      });
      await page.goto('/dashboard');
      await page
        .getByRole('button', {
          name: es ? 'Nueva Propuesta' : 'New Proposal',
          exact: true,
        })
        .click();
      const form = page.getByRole('tabpanel', {
        name: es
          ? 'Formulario de propuesta al cliente'
          : 'Client proposal form',
      });
      await expect(
        page.getByRole('button', { name: /AAPL.*Apple Inc/ }),
      ).toBeVisible();
      const search = page.getByLabel(
        es ? 'Buscar por empresa o símbolo' : 'Search by company or symbol',
      );
      await search.fill('NVIDIA');
      await page
        .getByRole('button', { name: /NVDA.*NVIDIA Corporation/ })
        .click();
      await expect(
        page.getByRole('button', {
          name: es ? 'Revisar propuesta' : 'Review proposal',
          exact: true,
        }),
      ).toBeEnabled();
      await expect(page.getByRole('spinbutton')).toHaveCount(0);
      await expect(form.getByRole('alert')).toHaveCount(0);
      for (const width of [320, 390, 768, 1440, 2560]) {
        await page.setViewportSize({ width, height: 1000 });
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          )
          .toBe(true);
        if ([390, 1440].includes(width)) {
          await page.evaluate(() =>
            window.scrollTo({ top: 0, behavior: 'instant' }),
          );
          await page.screenshot({
            path: info.outputPath(`proposal-${width}.png`),
            fullPage: true,
            animations: 'disabled',
          });
        }
      }
      await page
        .getByRole('button', {
          name: es ? 'Revisar propuesta' : 'Review proposal',
          exact: true,
        })
        .click();
      const review = page.getByRole('region', {
        name: es ? 'Resumen de la propuesta' : 'Proposal summary',
      });
      await expect(
        review.getByText(es ? '0,5' : '0.5', { exact: true }),
      ).toBeVisible();
      await expect(
        review.getByText('$100.00 USD', { exact: true }),
      ).toBeVisible();
      expect(posts).toEqual([]);
      await page
        .getByLabel(es ? 'Monto en acciones (USD)' : 'Stock investment (USD)', {
          exact: true,
        })
        .fill('50');
      await expect(
        page.getByRole('button', {
          name: es ? 'Enviar propuesta al cliente' : 'Send proposal to client',
          exact: true,
        }),
      ).toHaveCount(0);
      await search.fill('apple');
      await expect(
        page.getByRole('button', {
          name: es ? 'Revisar propuesta' : 'Review proposal',
          exact: true,
        }),
      ).toBeDisabled();
      await page.getByRole('button', { name: /AAPL.*Apple Inc/ }).click();
      await page
        .getByRole('button', {
          name: es ? 'Revisar propuesta' : 'Review proposal',
          exact: true,
        })
        .click();
      await expect(form.getByRole('alert')).toContainText(
        es ? 'unidades completas' : 'whole shares',
      );
      await search.fill('nvda');
      await page
        .getByRole('button', { name: /NVDA.*NVIDIA Corporation/ })
        .click();
      await page
        .getByLabel(es ? 'Monto en acciones (USD)' : 'Stock investment (USD)', {
          exact: true,
        })
        .fill('100');
      await page
        .getByRole('button', {
          name: es ? 'Revisar propuesta' : 'Review proposal',
          exact: true,
        })
        .click();
      await page
        .getByRole('button', {
          name: es ? 'Enviar propuesta al cliente' : 'Send proposal to client',
          exact: true,
        })
        .click();
      await expect.poll(() => posts.length).toBe(1);
      expect(posts[0]).toEqual({
        investor_id: clientId,
        symbol: 'NVDA',
        side: 'buy',
        qty: '0.5',
        type: 'limit',
        limit_price: '200.00',
      });
      await expect(
        page.getByText('$102.00 USD', { exact: true }).first(),
      ).toBeVisible();
      expect(
        paths.some((path) => /\/api\/v1\/(orders|wallet|kyc)\//.test(path)),
      ).toBe(false);
      expect(errors).toEqual([]);
    });
  }
