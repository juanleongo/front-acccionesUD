import { test, expect } from '@playwright/test';
import { installPremiumFixtures } from '../fixtures/premium';
import {
  checkLayout,
  checkMatrix,
  navigateWorkspace,
} from '../fixtures/responsive-layout';

for (const locale of ['es', 'en'])
  for (const theme of ['light', 'dark']) {
    test(`premium views ${locale}/${theme}: subscription, payments, tools and mobile dialogs`, async ({
      page,
    }, info) => {
      await page.addInitScript(
        ({ locale, theme }) => {
          localStorage.setItem('acciones_ud_locale', locale);
          localStorage.setItem('acciones_ud_theme', theme);
        },
        { locale, theme },
      );
      const fixture = await installPremiumFixtures(page);
      await page.goto('/subscription/success');
      await expect(
        page.getByRole('heading', {
          name: locale === 'es' ? 'Mi cuenta Premium' : 'My Premium account',
        }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', {
          name: locale === 'es' ? 'Quitar AAPL' : 'Remove AAPL',
        }),
      ).toBeVisible();
      await expect(
        page.getByText(
          locale === 'es' ? 'Objetivo alcanzado' : 'Target reached',
          { exact: true },
        ),
      ).toBeVisible();
      await expect(page.locator('main')).toContainText(
        locale === 'es' ? '0,4754' : '0.4754',
      );
      await checkMatrix(page, 'premium-live', info, true);
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: info.outputPath(`premium-${width}.png`),
          fullPage: true,
          animations: 'disabled',
        });
      }
      await page
        .getByRole('button', {
          name: locale === 'es' ? 'Ver detalle' : 'View details',
          exact: true,
        })
        .first()
        .click();
      await expect(page.getByRole('dialog')).toContainText(
        locale === 'es' ? 'Detalle del pago' : 'Payment details',
      );
      await expect(page.getByRole('dialog')).not.toContainText(
        'private-invoice-reference',
      );
      await checkMatrix(page, 'payment-dialog', info, false);
      const dialogSurface = await page.getByRole('dialog').evaluate((node) => {
        const css = getComputedStyle(node);
        return {
          gradient: css.backgroundImage.includes('gradient'),
          padding: parseFloat(css.paddingLeft),
        };
      });
      expect(dialogSurface.gradient).toBe(true);
      expect(dialogSurface.padding).toBeGreaterThan(0);
      await page.keyboard.press('Escape');
      await page
        .getByRole('button', {
          name: locale === 'es' ? 'Cancelar renovación' : 'Cancel renewal',
        })
        .click();
      await expect(
        page.getByRole('dialog').getByRole('button', {
          name: locale === 'es' ? 'Confirmar' : 'Confirm',
          exact: true,
        }),
      ).toBeDisabled();
      await page
        .getByRole('dialog')
        .getByRole('textbox')
        .fill('Quiero pausar la renovación y mantener el período actual.');
      await page.getByRole('dialog').getByRole('checkbox').check();
      await checkMatrix(page, 'cancel-dialog', info, false);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({
        path: info.outputPath('cancel-dialog.png'),
        animations: 'disabled',
      });
      await page.keyboard.press('Escape');
      expect(fixture.writes).toEqual([]);
      await page.goto('/dashboard');
      await expect(
        page.getByRole('heading', { name: /Hola|Hello/ }),
      ).toBeVisible();
      await page.setViewportSize({ width: 390, height: 844 });
      await navigateWorkspace(
        page,
        locale === 'es' ? 'Depósitos & Retiros' : 'Deposits & Withdrawals',
      );
      const bank = page.getByRole('region', {
        name:
          locale === 'es'
            ? 'Detalle de la cuenta seleccionada'
            : 'Selected account details',
      });
      await expect(bank).toContainText('****1234');
      await expect(bank).toContainText('Daniel Alejandro Sanabria Rivera');
      await checkMatrix(page, 'linked-bank-details', info, false);
    });
  }

test('standard account and confirmed mutations retain API contracts and entitlement checks', async ({
  page,
}, info) => {
  const fixture = await installPremiumFixtures(page, false);
  await page.goto('/subscription/cancel');
  await expect(
    page.getByText('Cuenta estándar', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Herramientas Premium', { exact: true }),
  ).toHaveCount(0);
  expect(
    fixture.reads.some((path) => path.startsWith('/api/v1/watchlists')),
  ).toBe(false);
  await page
    .getByRole('button', { name: 'Contratar plan', exact: true })
    .last()
    .click();
  expect(fixture.writes).toEqual([]);
  await page.getByRole('dialog').getByRole('checkbox').check();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Confirmar', exact: true })
    .click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
    'No pudimos completar',
  );
  expect(fixture.writes).toContainEqual({
    path: '/api/v1/subscriptions/checkout',
    body: { plan: 'annual' },
  });
  await page.keyboard.press('Escape');
  fixture.setPremium(true);
  await page.reload();
  await expect(
    page.getByText('Herramientas Premium', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Cancelar renovación', exact: true })
    .click();
  await page.getByLabel('Motivo', { exact: true }).fill('Pausa de renovación');
  await page.getByRole('dialog').getByRole('checkbox').check();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Confirmar', exact: true })
    .click();
  await expect(
    page.getByText(
      'Conservas el acceso hasta el final del período contratado.',
    ),
  ).toBeVisible();
  await expect(
    page.getByText('Herramientas Premium', { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel('Nombre de la lista', { exact: true })
    .fill('Ideas para explorar');
  await page.getByRole('button', { name: 'Crear lista', exact: true }).click();
  await expect
    .poll(
      () =>
        fixture.writes.filter((write) => write.path === '/api/v1/watchlists')
          .length,
    )
    .toBe(1);
  await page.getByLabel('Símbolo para seguir', { exact: true }).fill('JPM');
  await page
    .getByRole('button', { name: 'Agregar instrumento', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Quitar JPM', exact: true }),
  ).toBeVisible();
  await page.getByLabel('Símbolo de la alerta', { exact: true }).fill('JPM');
  await page
    .getByLabel('Precio objetivo (USD)', { exact: true })
    .fill('0.4754');
  await page.getByRole('button', { name: 'Crear alerta', exact: true }).click();
  await expect
    .poll(() =>
      fixture.writes.some((write) => write.path === '/api/v1/price-alerts'),
    )
    .toBe(true);
  expect(fixture.writes).toContainEqual({
    path: '/api/v1/price-alerts',
    body: { symbol: 'JPM', comparator: 'above', threshold: '0.4754' },
  });
  await page
    .getByRole('button', { name: 'Eliminar', exact: true })
    .first()
    .click();
  expect(
    fixture.writes.some(
      (write) => write.path === '/api/v1/price-alerts/alert-1',
    ),
  ).toBe(false);
  await page
    .getByRole('button', { name: 'Confirmar eliminación', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(fixture.writes).toContainEqual({
    path: '/api/v1/price-alerts/alert-1',
    body: undefined,
  });
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect
    .poll(() => fixture.reads.some((path) => path.includes('cursor=next-page')))
    .toBe(true);
  await page.setViewportSize({ width: 320, height: 740 });
  await checkLayout(page, 'interactive-premium-mobile', info);
});
