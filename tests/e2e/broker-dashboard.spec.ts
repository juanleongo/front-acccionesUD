import { expect, test } from '@playwright/test';
import { accountFixture } from '../fixtures/account';

for (const locale of ['es', 'en'] as const)
  for (const theme of ['light', 'dark'] as const) {
    test(`comisionista: tareas, permisos y cuenta personal ${locale}/${theme}`, async ({
      page,
    }, info) => {
      const es = locale === 'es';
      const user = accountFixture(['broker', 'investor']);
      const instant = '2026-11-30T15:00:00Z';
      const financialReads: string[] = [];
      const errors: string[] = [];
      let finishFailedSend: (() => void) | undefined;
      const firstSend = new Promise<void>((resolve) => {
        finishFailedSend = resolve;
      });
      let sendAttempts = 0;
      const conversation = [
        {
          id: 'first',
          proposal_id: 'proposal-one',
          author_id: 'one',
          body: 'Gracias por la propuesta.',
          created_at: instant,
        },
      ];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(
        ({ locale, theme }) => {
          localStorage.setItem('acciones_ud_locale', locale);
          localStorage.setItem('acciones_ud_theme', theme);
        },
        { locale, theme },
      );
      const clients = ['one', 'two'].map((id) => ({
        investor_id: id,
        name: `Cliente ${id}`,
        link_id: `link-${id}`,
        since: instant,
        trading_authorized: false,
        order_review_enabled: true,
      }));
      const proposal = {
        id: 'proposal-one',
        link_id: 'link-one',
        status: 'accepted',
        status_reason: null,
        current_version: 1,
        accepted_version: 1,
        order_id: null,
        failure_code: null,
        broker: { id: user.user_id, name: 'Ana Pérez' },
        investor: { id: 'one', name: 'Cliente one' },
        created_at: instant,
        updated_at: instant,
        expires_at: '2026-12-30T15:00:00Z',
        symbol: 'MSFT',
        side: 'buy',
        qty: '2.000000000',
        type: 'market',
        estimated_cost: '800',
      };
      await page.route('**/api/**', async (route) => {
        const url = new URL(route.request().url());
        const path = url.pathname;
        if (
          /^\/api\/v1\/(wallet|kyc|portfolio|orders|subscriptions)(\/|$)/.test(
            path,
          )
        )
          financialReads.push(path);
        let data: unknown;
        if (path === '/api/v1/users/me') data = user;
        else if (path === '/api/v1/broker/clients') data = clients;
        else if (path === '/api/v1/broker/link-requests') data = [];
        else if (path === `/api/v1/brokers/${user.user_id}`)
          data = {
            id: user.user_id,
            name: 'Ana Pérez',
            firm_name: 'Firma UD',
            specialty: 'Acciones',
            description: 'Asesoría para clientes vinculados.',
            years_experience: 8,
            certifications: ['AMV'],
            reputation: {
              broker_id: user.user_id,
              name: 'Ana Pérez',
              average: '4.8',
              reviews_count: 5,
              converted_proposals: 3,
              distinct_investors: 4,
              years_experience: 8,
              broker_since: instant,
            },
          };
        else if (path === '/api/v1/broker/proposals')
          data = { items: [proposal], next_cursor: null };
        else if (path === '/api/v1/broker/proposals/proposal-one')
          data = {
            ...proposal,
            versions: [
              {
                ...proposal,
                version: 1,
                reference_price: '400',
                limit_price: null,
              },
            ],
            decisions: [],
          };
        else if (path.endsWith('/messages')) {
          if (route.request().method() === 'POST') {
            const { body } = route.request().postDataJSON() as { body: string };
            sendAttempts++;
            if (sendAttempts === 1) {
              await firstSend;
              return route.fulfill({
                status: 500,
                json: { code: 'SEND_FAILED' },
              });
            }
            const message = {
              id: 'sent',
              proposal_id: proposal.id,
              author_id: user.user_id,
              body,
              created_at: instant,
            };
            conversation.push(message);
            data = message;
          } else data = { items: conversation, next_cursor: null };
        } else if (path === '/api/v1/broker/order-reviews')
          data = [
            {
              id: 'review-stop',
              symbol: 'AAPL',
              side: 'buy',
              qty: '1.250000000',
              type: 'stop_limit',
              status: 'pending_broker_review',
              limit_price: '105',
              stop_price: '100',
              trail_percent: null,
              trail_price: null,
              order_class: 'simple',
              time_in_force: 'gtc',
              estimated_amount: '131.25',
              created_at: instant,
            },
          ];
        else if (path === '/api/v1/kyc/status')
          data = { has_account: false, status: null };
        else if (path === '/api/v1/wallet/balances')
          data = {
            status: 'ACTIVE',
            currency: 'USD',
            cash: '1000',
            cash_withdrawable: '1000',
            buying_power: '1000',
            equity: '1000',
            portfolio_value: '1000',
            long_market_value: '0',
            retrieved_at: instant,
            unavailable: false,
          };
        else if (path === '/api/v1/broker-links/current')
          data = {
            link: null,
            trading_authorization: null,
            pending_broker_selection: false,
            suggestions: [],
          };
        else if (path === '/api/v1/portfolio/positions')
          data = { positions: [], positions_as_of: instant };
        else
          return route.fulfill({
            status: 503,
            json: { code: 'TEST_UNAVAILABLE' },
          });
        return route.fulfill({ json: data });
      });
      await page.goto('/dashboard');
      await expect(
        page.getByRole('heading', {
          name: es
            ? 'Portal del Comisionista · Resumen Operativo'
            : 'Broker Portal · Operations Overview',
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', {
          name: es ? 'Nueva Propuesta' : 'New Proposal',
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', {
          name: es ? 'Terminal de Órdenes' : 'Order Terminal',
          exact: true,
        }),
      ).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: 'Premium', exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByText('Cliente two', { exact: true }),
      ).toBeVisible();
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
            path: info.outputPath(`broker-${width}.png`),
            fullPage: true,
          });
        }
      }
      expect(financialReads).toEqual([]);
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page
        .getByRole('button', {
          name: es ? 'Mi cuenta y seguridad' : 'My account & security',
          exact: true,
        })
        .click();
      const account = page.getByRole('dialog');
      await expect(
        account.getByRole('button', {
          name: /Editar Intereses|Edit Interests/,
        }),
      ).toHaveCount(0);
      await expect(
        account.getByText(
          /Nivel de Inversor|Investor Level|Trámite KYC|KYC Verification/,
        ),
      ).toHaveCount(0);
      await account
        .getByRole('button', {
          name: es ? 'Cerrar ventana' : 'Close dialog',
          exact: true,
        })
        .click();
      await page
        .getByRole('button', { name: es ? 'Proponer' : 'Propose', exact: true })
        .nth(1)
        .click();
      await expect(page.locator('select#broker-prop-client')).toHaveValue(
        'two',
      );
      await page
        .getByRole('button', {
          name: es ? 'Resumen profesional' : 'Professional overview',
          exact: true,
        })
        .click();
      await page
        .getByRole('button', {
          name: es ? 'Revisar órdenes' : 'Review orders',
          exact: true,
        })
        .click();
      await expect(
        page.getByText(es ? 'Stop con límite' : 'Stop limit', { exact: false }),
      ).toBeVisible();
      await expect(
        page.getByText(es ? 'Precio de activación:' : 'Stop price:', {
          exact: false,
        }),
      ).toContainText('$100.00');
      await page
        .getByRole('button', {
          name: es ? 'Resumen profesional' : 'Professional overview',
          exact: true,
        })
        .click();
      await page
        .getByRole('button', {
          name: es ? 'Abrir propuesta MSFT' : 'Open proposal MSFT',
          exact: true,
        })
        .click();
      await expect(
        page.getByRole('button', {
          name: es ? 'Aprobar y crear orden' : 'Approve and create order',
          exact: true,
        }),
      ).toBeVisible();
      const thread = page.getByRole('log', {
        name: es ? 'Mensajes de la propuesta' : 'Proposal messages',
      });
      await expect(thread.getByText('Gracias por la propuesta.')).toBeVisible();
      if (es && theme === 'light') {
        const approval = page.getByRole('button', {
          name: 'Aprobar y crear orden',
          exact: true,
        });
        const message = page.getByRole('textbox', {
          name: 'Escribe un mensaje a tu cliente',
        });
        await message.fill('Quedo pendiente.');
        await message.press('Enter');
        await expect(
          page.getByText('Enviando mensaje…', { exact: true }),
        ).toBeVisible();
        await expect(approval).toBeEnabled();
        await expect(
          thread.getByText('Gracias por la propuesta.'),
        ).toBeVisible();
        finishFailedSend?.();
        await expect(
          page
            .getByRole('alert')
            .filter({ hasText: 'No se pudo enviar el mensaje' }),
        ).toBeVisible();
        await expect(message).toHaveValue('Quedo pendiente.');
        await page.getByRole('button', { name: 'Enviar', exact: true }).click();
        await expect(
          thread.getByText('Quedo pendiente.', { exact: true }),
        ).toBeVisible();
        await expect(
          page.getByText('Mensaje enviado.', { exact: true }),
        ).toBeVisible();
        await expect(message).toHaveValue('');
        await expect(
          page.getByText('Operación confirmada por el servidor.'),
        ).toHaveCount(0);
        expect(sendAttempts).toBe(2);
      }
      for (const width of [320, 390, 1440, 2560]) {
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
      await expect(
        page.getByRole('button', {
          name: es ? 'Operar en Terminal' : 'Trade in Terminal',
          exact: true,
        }),
      ).toHaveCount(0);
      expect(financialReads).toEqual([]);
      await page
        .getByRole('button', {
          name: es ? 'Mi cuenta de inversión' : 'My investment account',
          exact: true,
        })
        .click();
      await expect(
        page.getByRole('button', {
          name: es ? 'Terminal de Órdenes' : 'Order Terminal',
          exact: true,
        }),
      ).toBeVisible();
      await expect
        .poll(() => financialReads.includes('/api/v1/wallet/balances'))
        .toBe(true);
      await page
        .getByRole('button', {
          name: es ? 'Portal comisionista' : 'Broker portal',
          exact: true,
        })
        .click();
      await expect(
        page.getByRole('button', {
          name: es ? 'Nueva Propuesta' : 'New Proposal',
          exact: true,
        }),
      ).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
