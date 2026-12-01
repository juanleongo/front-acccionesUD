import { expect, test } from '@playwright/test';
import { installResponsiveFixtures } from '../fixtures/responsive';

for (const locale of ['es', 'en'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`preferencias, avisos y recuperación ${locale}/${theme}`, async ({
      page,
    }, info) => {
      const es = locale === 'es';
      const instant = '2026-11-30T15:00:00Z';
      let portfolio = {
        view_type: 'table',
        sort_by: 'symbol',
        sort_direction: 'asc',
        hide_threshold: '0.00',
      };
      let notices = 0;
      let recovered = 0;
      const published = es ? 'Mercado cerrado' : 'Market closed';
      await installResponsiveFixtures(page, false);
      await page.addInitScript(
        ({ locale, theme }) => {
          localStorage.setItem('acciones_ud_locale', locale);
          localStorage.setItem('acciones_ud_theme', theme);
        },
        { locale, theme },
      );
      await page.route('**/api/v1/users/preferences/orders', (route) =>
        route.fulfill({
          json: {
            default_order_type: 'limit',
            daily_order_limit: 12,
            high_order_threshold_usd: '500.00',
            extra_confirmation: true,
          },
        }),
      );
      await page.route(
        '**/api/v1/users/preferences/portfolio',
        async (route) => {
          if (route.request().method() === 'PUT')
            portfolio = route.request().postDataJSON();
          await route.fulfill({ json: portfolio });
        },
      );
      await page.route(
        '**/api/v1/users/me/mfa/recovery-codes',
        async (route) => {
          recovered += 1;
          await route.fulfill({
            json: { recovery_codes: ['TEST-001', 'TEST-002'] },
          });
        },
      );
      await page.route('**/api/v1/notifications?*', async (route) => {
        notices += 1;
        const previous = {
          id: 'old',
          title: 'Earlier notice',
          event_type: 'market_open',
          payload: {},
          created_at: instant,
        };
        await route.fulfill({
          json:
            notices > 1
              ? [
                  previous,
                  {
                    id: 'new',
                    title: 'market_close',
                    body: 'Trading ended.',
                    event_type: 'market_close',
                    payload: {
                      event: 'market_close',
                      next_close: '2026-12-01T21:00:00Z',
                      observed_at: instant,
                    },
                    created_at: instant,
                  },
                ]
              : [previous],
        });
      });
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const visit = async (name: string) => {
        await page.getByRole('button', { name, exact: true }).click();
      };
      const checkWidths = async () => {
        for (const width of [320, 390, 768, 1440, 2560]) {
          await page.setViewportSize({ width, height: 1000 });
          await expect
            .poll(() =>
              page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
            )
            .toBe(true);
        }
        await page.setViewportSize({ width: 1440, height: 1000 });
      };
      await page.goto('/dashboard');
      await visit(es ? 'Terminal de Órdenes' : 'Order Terminal');
      await expect(
        page.getByLabel(es ? 'Tipo de orden' : 'Order type', { exact: true }),
      ).toHaveValue('limit');
      await page
        .getByText(es ? 'Preferencias de órdenes' : 'Order preferences', {
          exact: true,
        })
        .click();
      await expect(
        page.getByLabel(es ? 'Límite diario de órdenes' : 'Daily order limit'),
      ).toHaveValue('12');
      await checkWidths();
      const toast = page.getByRole('complementary', {
        name: es ? 'Avisos en vivo' : 'Live notices',
      });
      await expect(toast.getByText(published, { exact: true })).toBeVisible();
      await expect(
        toast.getByText(es ? 'Mercado abierto' : 'Market open', {
          exact: true,
        }),
      ).toHaveCount(0);
      await page.setViewportSize({ width: 390, height: 800 });
      await page.evaluate(() => window.scrollTo(0, 400));
      const backToTop = page.getByRole('button', {
        name: es ? 'Volver arriba' : 'Back to top',
      });
      await expect(backToTop).toBeVisible();
      await expect
        .poll(async () => {
          const noticeBox = await toast.boundingBox();
          const buttonBox = await backToTop.boundingBox();
          return Boolean(
            noticeBox &&
            buttonBox &&
            noticeBox.y + noticeBox.height <= buttonBox.y,
          );
        })
        .toBe(true);
      await toast
        .getByRole('button', {
          name: es ? 'Cerrar este aviso' : 'Dismiss this notice',
        })
        .click();
      await page.setViewportSize({ width: 1440, height: 1000 });
      await visit(es ? 'Notificaciones' : 'Notifications');
      const marketNotice = page.getByRole('article').filter({
        has: page.getByRole('heading', { name: published, exact: true }),
      });
      await expect(
        marketNotice.getByText(es ? 'Próximo cierre' : 'Next closing', {
          exact: true,
        }),
      ).toBeVisible();
      await expect(marketNotice).not.toContainText(
        /market_close|next_close|Trading ended/,
      );
      await checkWidths();
      await page.setViewportSize({ width: 390, height: 900 });
      await marketNotice.screenshot({
        path: info.outputPath('aviso-movil.png'),
      });
      await page.setViewportSize({ width: 1440, height: 1000 });
      await visit(es ? 'Portafolio' : 'Portfolio');
      await page
        .getByText(
          es ? 'Preferencias del portafolio' : 'Portfolio preferences',
          { exact: true },
        )
        .click();
      await expect(
        page.getByLabel(es ? 'Vista predeterminada' : 'Default view'),
      ).toHaveValue('table');
      const threshold = page.getByLabel(
        es ? 'Ocultar valores menores de (USD)' : 'Hide values below (USD)',
      );
      const thresholdText = es ? '25,50' : '25.50';
      await threshold.fill(thresholdText);
      await visit(es ? 'Tarjetas' : 'Cards');
      await expect.poll(() => portfolio.view_type).toBe('cards');
      await expect(threshold).toHaveValue(thresholdText);
      await expect(
        page.getByLabel(es ? 'Vista predeterminada' : 'Default view'),
      ).toHaveValue('cards');
      await visit(es ? 'Guardar preferencias' : 'Save preferences');
      await expect(
        page.getByText(es ? 'Preferencias guardadas.' : 'Preferences saved.'),
      ).toBeVisible();
      expect(portfolio).toMatchObject({
        view_type: 'cards',
        hide_threshold: '25.50',
      });
      await checkWidths();
      await page
        .getByText(
          es ? 'Preferencias del portafolio' : 'Portfolio preferences',
          { exact: true },
        )
        .locator('xpath=ancestor::details')
        .screenshot({ path: info.outputPath('preferences.png') });
      await visit(es ? 'Mi Perfil & KYC' : 'My Profile & KYC');
      const profile = page.getByRole('dialog');
      await expect(
        profile.getByRole('heading', {
          name: es ? 'Códigos de recuperación MFA' : 'MFA recovery codes',
        }),
      ).toBeVisible();
      await visit(
        es ? 'Regenerar códigos de recuperación' : 'Regenerate recovery codes',
      );
      expect(recovered).toBe(0);
      await visit(es ? 'Confirmar regeneración' : 'Confirm regeneration');
      await expect(profile.getByText('TEST-001')).toBeVisible();
      expect(recovered).toBe(1);
      await checkWidths();
      expect(errors).toEqual([]);
    });
  }
}
