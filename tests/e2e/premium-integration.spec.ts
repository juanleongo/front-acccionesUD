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
        .getByRole('tab', {
          name:
            locale === 'es'
              ? 'Suscripción y pagos'
              : 'Subscription and payments',
        })
        .click();
      await checkMatrix(page, 'premium-billing', info, true);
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

test('el acceso concedido se identifica en el panel y abre herramientas sin precios', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('acciones_ud_locale', 'es');
  });
  const fixture = await installPremiumFixtures(page);
  await page.route('**/api/v1/subscriptions/me', (route) =>
    route.fulfill({
      json: {
        subscription: null,
        plan: null,
        latest_payment: null,
        next_charge_at: null,
      },
    }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await navigateWorkspace(page, 'Mi Perfil & KYC');
  const profile = page.getByRole('dialog');
  await expect(
    profile.getByText('Premium activo', { exact: true }),
  ).toBeVisible();
  await profile.getByRole('button', { name: 'Cerrar ventana' }).click();
  await page.getByRole('button', { name: 'Premium activo' }).click();
  await expect(
    page.getByText('Herramientas Premium', { exact: true }),
  ).toBeVisible();
  const billingTab = page.getByRole('tab', { name: 'Suscripción y pagos' });
  const toolsTab = page.getByRole('tab', { name: 'Herramientas' });
  await expect(toolsTab).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByText('Historial de pagos', { exact: true }),
  ).toBeHidden();
  await toolsTab.press('Home');
  await expect(billingTab).toBeFocused();
  await expect(
    page.getByText(/no tiene una suscripción de pago registrada/),
  ).toBeVisible();
  await expect(
    page.getByText('Herramientas Premium', { exact: true }),
  ).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Contratar plan' }),
  ).toHaveCount(0);
  expect(fixture.reads).not.toContain('/api/v1/subscriptions/plans');
});

test('recupera la sesión tras Stripe y activa Premium al recibir la confirmación', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('acciones_ud_locale', 'es'),
  );
  const fixture = await installPremiumFixtures(page, false);
  let signedIn = false;
  let renewals = 0;
  await page.route('**/api/v1/users/me', (route) =>
    signedIn
      ? route.fallback()
      : route.fulfill({ status: 401, json: { code: 'NOT_AUTHENTICATED' } }),
  );
  await page.route('**/api/v1/auth/refresh', (route) => {
    renewals++;
    return route.fulfill({
      status: 401,
      json: { code: 'NOT_AUTHENTICATED' },
    });
  });
  await page.route('**/api/v1/auth/login', (route) =>
    route.fulfill({
      json: {
        mfa_token: 'test-challenge',
        mfa_expires_at: new Date(Date.now() + 60000).toISOString(),
        totp_enrollment: null,
      },
    }),
  );
  await page.route('**/api/v1/auth/mfa/verify', (route) => {
    signedIn = true;
    return route.fulfill({
      json: {
        user: {
          user_id: '00000000-0000-4000-8000-000000000001',
          email: 'example@example.test',
          account_status: 'active',
        },
        recovery_codes: null,
        recovery_codes_remaining: null,
      },
    });
  });
  await page.goto('/subscription/success');
  await expect(page.locator('main').getByRole('alert')).toContainText(
    'No tienes que hacer otro pago.',
  );
  expect(renewals).toBe(1);
  await page.getByRole('link', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?checkout=success$/);
  await page
    .getByLabel('Correo electrónico', { exact: true })
    .fill('example@example.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('TestPassword123');
  await page
    .getByRole('button', { name: 'Iniciar sesión', exact: true })
    .click();
  const code = page.getByLabel('Código del autenticador');
  await code.fill('123456');
  await code.press('Enter');
  await expect(page).toHaveURL(/\/subscription\/success$/);
  await expect(page.getByText('Comprobando tu suscripción…')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Herramientas' })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Contratar plan' }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Herramientas Premium', { exact: true }),
  ).toHaveCount(0);
  fixture.setPremium(true);
  await expect(page.getByText('Acceso confirmado')).toBeVisible();
  await expect(
    page.getByText('Herramientas Premium', { exact: true }),
  ).toBeVisible();
  await page.getByRole('tab', { name: 'Suscripción y pagos' }).click();
  await expect(
    page.getByText('Historial de pagos', { exact: true }),
  ).toBeVisible();
  expect(fixture.writes).toEqual([]);
});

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
  await page.getByRole('tab', { name: 'Suscripción y pagos' }).click();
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
  await page.getByRole('tab', { name: 'Herramientas' }).click();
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
  await page.getByRole('tab', { name: 'Suscripción y pagos' }).click();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect
    .poll(() => fixture.reads.some((path) => path.includes('cursor=next-page')))
    .toBe(true);
  await page.setViewportSize({ width: 320, height: 740 });
  await checkLayout(page, 'interactive-premium-mobile', info);
});
