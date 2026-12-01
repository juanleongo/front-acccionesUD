import { expect, test } from '@playwright/test';
import { installResponsiveFixtures } from '../fixtures/responsive';

const id = 'f29510de-3c57-4a61-a061-ffac48e3d20a';
const broker = '00000000-0000-4000-8000-000000000001';
const investor = '00000000-0000-4000-8000-000000000009';
const date = '2026-11-30T15:00:00Z';
const period = { from: '2026-11-02', to: '2026-11-30' };
const amounts = {
  market_value: '200.00',
  cost_basis: '190.00',
  volume: '190.00',
  realized_pnl: { gross: '0.00', net: '0.00' },
  unrealized_pnl: '10.00',
  commissions: '1.00',
  profitability: '5.26',
};
const client = {
  ...amounts,
  positions_as_of: date,
  positions: [
    {
      symbol: 'TSLA',
      qty: '1E-9',
      market_value: '200.00',
      unrealized_pnl: '10.00',
    },
  ],
  executions: [
    {
      execution_id: 'execution-test',
      symbol: 'NVDA',
      side: 'buy',
      qty: '2E-9',
      price: '0.5432',
      executed_at: date,
      commission: '0.00',
    },
  ],
};
const detail = {
  id,
  owner_id: broker,
  owner_role: 'broker',
  type: 'broker',
  period,
  positions_as_of: date,
  generated_at: date,
  notified_at: null,
  content: {
    totals: { ...amounts, commissions_attributed: '1.00', client_count: 1 },
    clients: [
      { ...client, investor_id: investor, commissions_attributed: '1.00' },
    ],
  },
};

for (const locale of ['es', 'en'] as const)
  for (const theme of ['light', 'dark'] as const) {
    test(`reportes de cartera ${locale}/${theme}`, async ({ page }, info) => {
      const es = locale === 'es';
      await page.route('**/api/v1/**', (route) =>
        route.fulfill({ status: 503, json: { code: 'UNAVAILABLE_IN_TEST' } }),
      );
      await installResponsiveFixtures(page);
      await page.clock.setFixedTime(new Date(date));
      await page.addInitScript(
        ({ locale, theme }) => {
          localStorage.setItem('acciones_ud_locale', locale);
          localStorage.setItem('acciones_ud_theme', theme);
        },
        { locale, theme },
      );
      const submissions: unknown[] = [];
      await page.route('**/api/v1/broker/clients', (route) =>
        route.fulfill({
          json: [
            {
              investor_id: investor,
              name: 'Cliente Ejemplo',
              link_id: 'link-test',
              since: date,
              trading_authorized: false,
              order_review_enabled: false,
            },
          ],
        }),
      );
      await page.route(
        '**/api/v1/portfolio/broker/reports**',
        async (route) => {
          if (route.request().method() === 'POST') {
            submissions.push(route.request().postDataJSON());
            await route.fulfill({ json: detail });
          } else if (new URL(route.request().url()).pathname.endsWith(id)) {
            await route.fulfill({ json: detail });
          } else {
            await route.fulfill({
              json: {
                items: submissions.length ? [detail] : [],
                next_cursor: null,
              },
            });
          }
        },
      );
      await page.route(
        `**/api/v1/portfolio/broker/clients/${investor}/reports/${id}`,
        (route) =>
          route.fulfill({
            json: {
              ...detail,
              owner_role: 'investor',
              owner_id: investor,
              type: 'monthly',
              content: client,
            },
          }),
      );
      await page.route(
        `**/api/v1/portfolio/broker/clients/${investor}/positions`,
        (route) => route.fulfill({ json: { positions: [], currency: 'USD' } }),
      );
      await page.route(
        `**/api/v1/broker/clients/${investor}/orders**`,
        (route) => route.fulfill({ json: { items: [], next_cursor: null } }),
      );
      await page.goto('/dashboard');
      await page
        .getByRole('button', {
          name: es ? 'Clientes y propuestas' : 'Clients & proposals',
          exact: true,
        })
        .click();
      await page
        .getByRole('tab', { name: es ? 'Reportes' : 'Reports', exact: true })
        .click();
      const reports = page.getByRole('region', {
        name: es ? 'Reportes del comisionista' : 'Broker reports',
      });
      await reports
        .getByRole('button', {
          name: es ? 'Generar reporte' : 'Generate report',
          exact: true,
        })
        .click();
      await expect(reports.getByRole('alert')).toBeVisible();
      expect(submissions).toEqual([]);
      for (const [label, day] of [
        [es ? 'Desde' : 'From', 2],
        [es ? 'Hasta' : 'To', 30],
      ] as const) {
        await reports
          .getByRole('button', {
            name: `${es ? 'Elegir fecha' : 'Choose date'}: ${label}`,
          })
          .click();
        const calendar = reports.getByRole('dialog');
        await expect(calendar).toContainText(es ? 'noviembre' : 'November');
        await calendar
          .locator('button[data-day]')
          .filter({ hasText: new RegExp(`^${day}$`) })
          .click();
      }
      await reports
        .getByRole('button', {
          name: es ? 'Generar reporte' : 'Generate report',
          exact: true,
        })
        .click();
      const report = reports.getByRole('region', {
        name: es ? 'Resumen del período' : 'Period summary',
      });
      await expect(report).toBeFocused();
      expect(submissions).toEqual([period]);
      await report.getByText('Cliente Ejemplo', { exact: true }).click();
      await expect(
        report.getByText(es ? '0,000000001' : '0.000000001', { exact: true }),
      ).toBeVisible();
      await expect(
        report.getByText(es ? '0,000000002' : '0.000000002', { exact: true }),
      ).toBeVisible();
      for (const width of [320, 390, 768, 1440, 2560]) {
        await page.setViewportSize({ width, height: 950 });
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          )
          .toBe(true);
        if (width === 390 || width === 1440)
          await report.screenshot({
            path: info.outputPath(`report-${width}.png`),
          });
      }
      await page.setViewportSize({ width: 1440, height: 950 });
      await page
        .getByRole('tab', {
          name: es ? 'Solicitudes y Cartera' : 'Requests & Clients',
          exact: true,
        })
        .click();
      await page
        .locator('#broker-client-inspect')
        .selectOption(investor, { force: true });
      await page
        .getByLabel(es ? 'ID del reporte' : 'Report ID', { exact: true })
        .fill(id);
      await page
        .getByRole('button', {
          name: es ? 'Consultar reporte' : 'Look up report',
          exact: true,
        })
        .click();
      await expect(
        page
          .getByRole('region', {
            name: es ? 'Reporte del cliente' : 'Client report',
          })
          .getByText('TSLA', { exact: true }),
      ).toBeVisible();
    });
  }

test('el inversionista puede copiar el ID de su reporte', async ({ page }) => {
  await page.route('**/api/v1/**', (route) =>
    route.fulfill({ status: 503, json: { code: 'UNAVAILABLE_IN_TEST' } }),
  );
  await installResponsiveFixtures(page, false);
  await page.addInitScript(() => {
    localStorage.setItem('acciones_ud_locale', 'es');
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          localStorage.setItem('test-copied-report-id', value);
        },
      },
    });
  });
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Portafolio', exact: true }).click();
  await page.getByRole('tab', { name: /Reportes Consolidados/ }).click();
  await page
    .getByRole('button', { name: 'Ver resumen', exact: true })
    .first()
    .click();
  await page.getByRole('button', { name: 'Copiar ID', exact: true }).click();
  await expect(page.getByText('ID copiado.')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem('test-copied-report-id')),
    )
    .toBe('report-1');
});
