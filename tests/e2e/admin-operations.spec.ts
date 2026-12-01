import { expect, test } from '@playwright/test';
import { accountFixture } from '../fixtures/account';

for (const locale of ['es', 'en'] as const) {
  test(`administración M07 consulta datos y revisa operaciones sin aplicarlas (${locale})`, async ({
    page,
  }, testInfo) => {
    const instant = '2026-11-26T15:00:00Z';
    const fee = {
      id: '00000000-0000-4000-8000-000000000701',
      scope: 'default',
      version_no: 1,
      commission_rate_pct: '2',
      platform_share_pct: '60',
      broker_share_pct: '40',
      effective_from: instant,
      status: 'in_force',
      reason: 'Tarifa vigente',
      created_at: instant,
    };
    const market = {
      code: 'NYSE',
      name: 'New York Stock Exchange',
      timezone: 'America/New_York',
      default_schedule: { open_time: '09:30', close_time: '16:00' },
      overrides: [],
      commission_terms: {
        fee_version_id: fee.id,
        commission_rate_pct: '2',
        platform_share_pct: '60',
      },
      fee_origin: 'default',
      trading_halts: [],
    };
    let writes = 0;
    const directoryReads: URLSearchParams[] = [];
    const directory = Array.from({ length: 12 }, (_, index) => ({
      user_id: `user-${index + 1}`,
      email: `contacto${index + 1}@example.org`,
      first_names: 'Cuenta',
      last_names: `Prueba ${index + 1}`,
      phone: null,
      country: null,
      account_status: index === 0 ? 'pending_broker_activation' : 'active',
      is_premium: false,
      roles: ['investor'],
      broker_requested: index === 0,
      registered_at: instant,
      kyc_link_state: 'none',
      kyc_alpaca_account_id: null,
      kyc_status: null,
      kyc_status_updated_at: null,
      kyc_status_checked_at: null,
      kyc_reserved_at: null,
      kyc_created_at: null,
    }));
    await page.route('**/api/v1/users/me', (route) =>
      route.fulfill({ json: accountFixture(['administrator']) }),
    );
    await page.addInitScript((value) => {
      localStorage.setItem('acciones_ud_locale', value);
      localStorage.setItem('acciones_ud_theme', 'light');
    }, locale);
    await page.route('**/api/v1/admin/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      if (request.method() !== 'GET') {
        writes++;
        return route.fulfill({
          status: 409,
          json: { code: 'FEE_VERSION_CONFLICT' },
        });
      }
      let data: unknown = { items: [], next_cursor: null };
      if (path === '/api/v1/admin/users') {
        const { searchParams } = url;
        directoryReads.push(searchParams);
        const status = searchParams.get('account_status');
        const q = searchParams.get('q');
        const offset = Number(searchParams.get('offset') ?? 0);
        const limit = Number(searchParams.get('limit') ?? 50);
        const matching = directory.filter(
          (user) =>
            (!status || user.account_status === status) &&
            (!q || user.email.includes(q)),
        );
        data = {
          items: matching.slice(offset, offset + limit),
          total: matching.length,
          offset,
          limit,
        };
      } else if (path === '/api/v1/admin/audit-log')
        data = { items: [], total: 0, offset: 0, limit: 50 };
      else if (path === '/api/v1/admin/kpis') {
        expect(url.searchParams.get('from')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        data = {
          period: {},
          definitions_version: 'kpi-v1',
          computed_at: instant,
          as_of: instant,
          cache_hit: false,
          stale: false,
          metrics: {
            registered_users: {
              value: 12000,
              unit: 'users',
              definition: 'kpi-v1.registered_users',
            },
            active_users: {
              value: 450,
              unit: 'users',
              definition: 'kpi-v1.active_users',
            },
            users_by_type: {
              value: 14,
              unit: 'users',
              definition: 'kpi-v1.users_by_type',
              by_level: { beginner: 8, experienced: 6 },
              by_broker: { without_broker: 14 },
            },
            traded_volume_usd: {
              value: '5000.25',
              unit: 'USD',
              definition: 'kpi-v1.traded_volume_usd',
            },
            active_subscriptions: {
              value: 2,
              unit: 'subscriptions',
              definition: 'kpi-v1.active_subscriptions',
            },
            new_registrations: {
              value: 5,
              unit: 'users',
              definition: 'kpi-v1.new_registrations',
            },
            executions_count: {
              value: 12,
              unit: 'executions',
              definition: 'kpi-v1.executions_count',
            },
            platform_commissions_usd: {
              value: '15.42',
              unit: 'USD',
              definition: 'kpi-v1.platform_commissions_usd',
            },
            revenue_by_source: {
              value: '75.42',
              unit: 'USD',
              definition: 'kpi-v1.revenue_by_source',
            },
          },
        };
      } else if (path === '/api/v1/admin/fee-schedules')
        data = {
          items: [
            {
              scope: 'default',
              terms: market.commission_terms,
              current: fee,
              origin: 'default',
              scheduled: [],
            },
            {
              scope: 'NYSE',
              terms: market.commission_terms,
              current: fee,
              origin: 'default',
              scheduled: [],
            },
          ],
        };
      else if (path.endsWith('/versions'))
        data = { items: [fee], next_cursor: null };
      else if (path === '/api/v1/admin/markets') data = [market];
      else if (path === '/api/v1/admin/markets/NYSE') data = market;
      else if (path.endsWith('/schedule-overrides')) data = [];
      else if (path === '/api/v1/admin/commissions')
        data = {
          items: [],
          next_cursor: null,
          totals: {
            commission: '100',
            platform_share: '60',
            broker_share: '40',
            gross_amount: '5000',
            historical_terms_unknown_count: 0,
            complete: true,
          },
          by_market: {},
          by_broker: {},
        };
      return route.fulfill({ json: data });
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/admin');
    await expect(
      page.getByRole('heading', {
        name:
          locale === 'es' ? 'Indicadores de actividad' : 'Activity indicators',
      }),
    ).toBeVisible();
    await expect(
      page.getByText('$5,000.25 USD', { exact: true }),
    ).toBeVisible();
    const breakdowns = page.getByRole('button', {
      name: locale === 'es' ? 'Ver desglose' : 'View breakdown',
      exact: true,
    });
    await expect(breakdowns).toHaveCount(8);
    await expect(
      page.getByText(
        locale === 'es' ? 'Suscripciones activas' : 'Active subscriptions',
        { exact: true },
      ),
    ).toHaveCount(0);
    expect(
      directoryReads.filter((params) => params.has('offset')),
    ).toHaveLength(0);
    const indicatorNames =
      locale === 'es'
        ? [
            'Usuarios registrados',
            'Usuarios activos',
            'Inversionistas por perfil',
            'Volumen negociado',
          ]
        : [
            'Registered users',
            'Active users',
            'Investors by profile',
            'Traded volume',
          ];
    for (let index = 0; index < 4; index++) {
      await breakdowns.nth(index).click();
      const dialog = page.getByRole('dialog', { name: indicatorNames[index]! });
      await expect(dialog).toBeVisible();
      if (index === 0) {
        await expect(dialog.getByText('contacto1@example.org')).toBeVisible();
        expect(directoryReads.at(-1)?.has('account_status')).toBe(false);
        await dialog
          .getByRole('button', { name: locale === 'es' ? 'Siguiente' : 'Next' })
          .click();
        await expect(dialog.getByText('contacto12@example.org')).toBeVisible();
        expect(directoryReads.at(-1)?.get('offset')).toBe('10');
      } else if (index === 1) {
        await expect(dialog.getByText('contacto2@example.org')).toBeVisible();
        await expect(dialog.getByText('contacto1@example.org')).toHaveCount(0);
        expect(directoryReads.at(-1)?.get('account_status')).toBe('active');
        await dialog.getByRole('searchbox').fill('contacto12@');
        await dialog
          .getByRole('button', {
            name: locale === 'es' ? 'Buscar' : 'Search',
            exact: true,
          })
          .click();
        await expect(dialog.getByText('contacto12@example.org')).toBeVisible();
        expect(directoryReads.at(-1)?.get('q')).toBe('contacto12@');
        expect(directoryReads.at(-1)?.get('account_status')).toBe('active');
      } else {
        await expect(
          dialog.getByText(locale === 'es' ? 'Corte de datos' : 'Data as of', {
            exact: true,
          }),
        ).toBeVisible();
      }
      if (index === 3)
        await expect(
          dialog.getByText('$5,000.25 USD', { exact: true }),
        ).toBeVisible();
      if (index === 2) {
        await expect(
          dialog.getByRole('rowheader', {
            name: locale === 'es' ? /Principiante/ : /Beginner/,
          }),
        ).toBeVisible();
        await expect(
          dialog.getByRole('rowheader', {
            name: locale === 'es' ? /Sin comisionista/ : /Without a broker/,
          }),
        ).toBeVisible();
      } else if (index === 3) {
        await expect(
          dialog.getByText(
            locale === 'es'
              ? /El servidor no proporciona categorías/
              : /The server does not provide additional categories/,
          ),
        ).toBeVisible();
      }
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(breakdowns.nth(index)).toBeFocused();
    }
    await expect(page.locator('main')).not.toContainText('by_level');
    for (const [width, columns] of [
      [320, 1],
      [390, 1],
      [1024, 2],
      [1280, 4],
      [1440, 4],
      [2560, 4],
    ] as const) {
      await page.setViewportSize({ width, height: 1000 });
      const rows = await breakdowns.evaluateAll((buttons) => {
        const cardsPerRow = new Map<number, number>();
        for (const button of buttons) {
          const top = button.closest('article')!.getBoundingClientRect().top;
          cardsPerRow.set(top, (cardsPerRow.get(top) ?? 0) + 1);
        }
        return [...cardsPerRow.values()];
      });
      expect(rows).toEqual(Array.from({ length: 8 / columns }, () => columns));
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.locator('main').screenshot({
      path: testInfo.outputPath('kpi-breakdowns.png'),
      animations: 'disabled',
    });
    const tabs =
      locale === 'es'
        ? [
            'Comisiones',
            'Tarifas y versiones',
            'Pausas de negociación',
            'Cumplimiento',
            'Auditoría consolidada',
            'Horarios Bursátiles (Wall St.)',
          ]
        : [
            'Commissions',
            'Fees and versions',
            'Trading halts',
            'Compliance',
            'Consolidated audit',
            'Market Hours (Wall St.)',
          ];
    for (const tab of tabs) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      await expect(page.locator('main table').first()).toBeVisible();
      await expect(
        page.getByText(
          locale === 'es' ? 'Consultando registros…' : 'Loading records…',
        ),
      ).toHaveCount(0);
      for (const theme of ['light', 'dark']) {
        await page.evaluate((value) => {
          document.documentElement.dataset.theme = value;
        }, theme);
        for (const width of [320, 390, 1440, 2560]) {
          await page.setViewportSize({ width, height: 1000 });
          await expect
            .poll(() =>
              page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
            )
            .toBe(true);
          if (width === 390 || width === 1440)
            await page.locator('main').screenshot({
              path: testInfo.outputPath(
                `${tabs.indexOf(tab)}-${theme}-${width}.png`,
              ),
              animations: 'disabled',
            });
        }
      }
    }
    await page
      .getByRole('button', {
        name: locale === 'es' ? 'Tarifas y versiones' : 'Fees and versions',
        exact: true,
      })
      .click();
    await page
      .getByLabel(
        locale === 'es'
          ? 'Comisión total (%) · 0 a 10'
          : 'Total commission (%) · 0 to 10',
        { exact: true },
      )
      .fill('2.5');
    await page
      .getByLabel(
        locale === 'es'
          ? 'Parte de plataforma (%) · 0 a 100'
          : 'Platform share (%) · 0 to 100',
        { exact: true },
      )
      .fill('60');
    await page
      .getByLabel(
        locale === 'es'
          ? 'Motivo de la operación'
          : 'Reason for this operation',
        { exact: true },
      )
      .fill('Revisión de tarifas');
    await page
      .getByLabel(
        locale === 'es'
          ? 'Código de autenticación (6 dígitos)'
          : 'Authentication code (6 digits)',
        { exact: true },
      )
      .fill('123456');
    await page
      .getByRole('button', {
        name: locale === 'es' ? 'Revisar operación' : 'Review operation',
        exact: true,
      })
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(
      page.getByRole('button', {
        name: locale === 'es' ? 'Confirmar operación' : 'Confirm operation',
        exact: true,
      }),
    ).toBeDisabled();
    expect(writes).toBe(0);
    await page.getByRole('dialog').screenshot({
      path: testInfo.outputPath('fee-review.png'),
      animations: 'disabled',
    });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const analystToggle = page.getByRole('button', {
      name:
        locale === 'es'
          ? 'Cambiar a vista de Analista'
          : 'Switch to Analyst view',
    });
    await analystToggle.click();
    const analystMenu = page.getByRole('complementary', {
      name: locale === 'es' ? 'Módulos de Analista' : 'Analyst Modules',
    });
    const sections =
      locale === 'es'
        ? ['Cumplimiento', 'Auditoría consolidada', 'Bitácora de Auditoría']
        : ['Compliance', 'Consolidated audit', 'Audit Log'];
    await expect(analystMenu.getByRole('button')).toHaveText(sections);
    await expect(analystMenu.getByRole('button').first()).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(
      page.getByRole('heading', {
        name:
          locale === 'es'
            ? 'Cumplimiento y restricciones'
            : 'Compliance and restrictions',
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', {
        name:
          locale === 'es'
            ? 'Generar reporte del período'
            : 'Generate period report',
      }),
    ).toBeDisabled();

    await analystMenu
      .getByRole('button', { name: sections[1]!, exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: sections[1]!, exact: true }),
    ).toBeVisible();
    await page.setViewportSize({ width: 320, height: 900 });
    const modulePicker = page.locator('select#admin-module');
    await expect(modulePicker.locator('option:not([value=""])')).toHaveText(
      sections,
    );
    const auditLog = page.waitForRequest(
      (request) =>
        new URL(request.url()).pathname === '/api/v1/admin/audit-log',
    );
    await modulePicker.selectOption('audit', { force: true });
    await auditLog;
    await expect(
      page.getByRole('heading', {
        name: locale === 'es' ? 'Bitácora de auditoría' : 'Audit Log',
      }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole('button', {
        name:
          locale === 'es'
            ? 'Volver a Administración'
            : 'Back to Administration',
      })
      .click();
    await expect(analystToggle).toBeVisible();
    await expect(modulePicker).toHaveValue('fees');
    expect(writes).toBe(0);
    expect(errors).toEqual([]);
  });
}
