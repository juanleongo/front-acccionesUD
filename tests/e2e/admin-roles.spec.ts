import { expect, test, type Page } from '@playwright/test';
import { accountFixture } from '../fixtures/account';
import { installResponsiveFixtures } from '../fixtures/responsive';

const investmentApi =
  /\/api\/v1\/(wallet|kyc|orders|portfolio|instruments|subscriptions|watchlists|price-alerts)(?:\/|$)/;

async function fixture(
  page: Page,
  roles: string[],
  email = 'ana@example.test',
) {
  await installResponsiveFixtures(page, false, roles);
  let account = { ...accountFixture(roles), email };
  const forbidden: string[] = [];
  let logout = 0;
  page.on('request', (request) => {
    if (investmentApi.test(new URL(request.url()).pathname))
      forbidden.push(request.url());
  });
  await page.route('**/api/v1/users/me', async (route) => {
    if (route.request().method() === 'PATCH') {
      account = { ...account, ...route.request().postDataJSON() };
    }
    return route.fulfill({ json: account });
  });
  await page.route('**/api/v1/notifications**', (route) =>
    route.fulfill({
      json: [
        {
          id: 'admin-notice',
          event_type: 'admin_announcement',
          payload: {
            title: 'Account notice',
            message: 'An announcement for your account.',
          },
          created_at: '2026-11-30T15:00:00Z',
        },
      ],
    }),
  );
  await page.route('**/api/v1/users/preferences/channels', (route) =>
    route.fulfill({ json: { preferences: [] } }),
  );
  await page.route('**/api/v1/users/me/telegram', (route) =>
    route.fulfill({ json: { chat_id: null } }),
  );
  await page.route('**/api/v1/auth/login', (route) =>
    route.fulfill({
      json: {
        mfa_token: 'test-roles',
        mfa_expires_at: new Date(Date.now() + 600000).toISOString(),
        totp_enrollment: null,
      },
    }),
  );
  await page.route('**/api/v1/auth/mfa/verify', (route) =>
    route.fulfill({
      json: {
        user: {
          user_id: account.user_id,
          email: account.email,
          account_status: 'active',
        },
        recovery_codes: null,
        recovery_codes_remaining: null,
      },
    }),
  );
  await page.route('**/api/v1/auth/logout', (route) => {
    logout++;
    return route.fulfill({ status: 204 });
  });
  return {
    forbidden,
    get account() {
      return account;
    },
    get logout() {
      return logout;
    },
  };
}

async function login(page: Page, email: string, en = false) {
  await page.goto('/login');
  await page
    .getByLabel(en ? 'Email address' : 'Correo electrónico', { exact: true })
    .fill(email);
  await page
    .getByLabel(en ? 'Password' : 'Contraseña', { exact: true })
    .fill('TestPassword123');
  await page
    .getByRole('button', {
      name: en ? 'Sign in' : 'Iniciar sesión',
      exact: true,
    })
    .click();
  await page
    .getByLabel(en ? 'Authenticator code' : 'Código del autenticador', {
      exact: true,
    })
    .fill('123456');
  await page
    .getByRole('button', { name: en ? 'Verify' : 'Verificar', exact: true })
    .click();
}

for (const { role, path, title, section, endpoint } of [
  {
    role: 'auditor_analyst',
    path: '/auditor',
    title: 'Auditoría consolidada',
    section: 'Cumplimiento',
    endpoint: '/api/v1/admin/compliance/restrictions',
  },
  {
    role: 'director',
    path: '/director',
    title: 'Resumen y métricas',
    section: 'Tarifas y versiones',
    endpoint: '/api/v1/admin/fee-schedules',
  },
]) {
  test(`${role} entra a su portal y queda fuera de Administración y alta de personal`, async ({
    page,
  }) => {
    const state = await fixture(page, [role]);
    await page.setViewportSize({ width: 1440, height: 960 });
    await login(page, state.account.email);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(
      page.getByRole('heading', { name: title, exact: true }),
    ).toBeVisible();
    const loaded = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === endpoint && response.ok(),
    );
    await page.getByRole('button', { name: section, exact: true }).click();
    await loaded;
    await expect(
      page.getByRole('link', { name: 'Alta de personal' }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', {
        name: role === 'director' ? 'Cumplimiento' : 'Tarifas y versiones',
        exact: true,
      }),
    ).toHaveCount(0);
    for (const route of ['/admin', '/staff', '/dashboard/premium']) {
      await page.goto(route);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(
        page.getByRole('heading', { name: 'Alta de personal' }),
      ).toHaveCount(0);
    }
    expect(state.forbidden).toEqual([]);
  });
}

test('el administrador crea el tipo de cuenta seleccionado y descarta su clave 2FA', async ({
  page,
}) => {
  await fixture(page, ['administrator']);
  const roles: string[] = [];
  await page.route('**/api/v1/admin/users/staff', async (route) => {
    const { role, first_names, email } = route.request().postDataJSON();
    expect(first_names).toBe('María');
    expect(email).toBe('staff@example.test');
    roles.push(role);
    await route.fulfill({
      status: 201,
      json: {
        role,
        user_id: '00000000-0000-4000-8000-000000000109',
        account_status: 'active',
        totp_secret: 'JBSWY3DPEHPK3PXP',
        otpauth_uri: 'otpauth://totp/AccionesUD:staff?secret=JBSWY3DPEHPK3PXP',
      },
    });
  });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/admin');
  await page.getByRole('link', { name: 'Alta de personal' }).click();
  await expect(page).toHaveURL(/\/staff$/);
  await page.setViewportSize({ width: 320, height: 820 });
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.locator('main').getByRole('alert')).toHaveText(
    'Selecciona un tipo de cuenta.',
  );
  await page.getByRole('button', { name: 'Selecciona un rol' }).click();
  for (const option of ['Administrador', 'Auditor analista', 'Director']) {
    await expect(
      page.getByRole('option', { name: option, exact: true }),
    ).toBeVisible();
  }
  await page
    .getByRole('option', { name: 'Auditor analista', exact: true })
    .click();
  await page.getByLabel('Nombres', { exact: true }).fill('María');
  await page.getByLabel('Apellidos', { exact: true }).fill('Pérez');
  await page
    .getByLabel('Correo electrónico', { exact: true })
    .fill('staff@example.test');
  await page
    .getByLabel('Teléfono con indicativo', { exact: true })
    .fill('+573001234567');
  await page
    .getByLabel('Contraseña inicial', { exact: true })
    .fill('InitialPassword123');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(
    page.getByRole('img', { name: 'Código QR de configuración 2FA' }),
  ).toBeVisible();
  await expect(
    page.getByText('Auditor analista · /auditor', { exact: true }),
  ).toBeVisible();
  expect(roles).toEqual(['auditor_analyst']);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole('button', { name: 'Terminar y ocultar clave' }).click();
  await expect(
    page.getByRole('img', { name: 'Código QR de configuración 2FA' }),
  ).toHaveCount(0);
});

for (const locale of ['es', 'en'] as const) {
  test(`administrator uses own profile and notifications without investment requests (${locale})`, async ({
    page,
  }, info) => {
    const en = locale === 'en';
    await page.addInitScript((value) => {
      localStorage.setItem('acciones_ud_locale', value);
      localStorage.setItem('acciones_ud_theme', 'light');
    }, locale);
    const state = await fixture(page, ['administrator']);
    await login(page, state.account.email, en);
    await expect(page).toHaveURL(/\/admin$/);
    const header = page.getByRole('banner');
    await expect(
      header.getByRole('link', {
        name: en ? 'Back to home' : 'Volver a la portada',
      }),
    ).toHaveAttribute('href', '/');
    await expect(page.locator('a[href="/dashboard"]')).toHaveCount(0);
    await header
      .getByRole('button', {
        name: en ? 'My profile' : 'Mi perfil',
        exact: true,
      })
      .click();
    await page
      .getByRole('menuitem', {
        name: en ? 'View profile' : 'Ver perfil',
        exact: true,
      })
      .click();
    const profile = page.getByRole('region', {
      name: en ? 'My account profile' : 'Mi perfil de cuenta',
    });
    await expect(profile).toBeVisible();
    await expect(profile).not.toContainText(
      /Principiante|Beginner|KYC|Sectores|Sectors/,
    );
    await page.locator('#personal-first_names').fill('ANA MARIA');
    await page
      .getByRole('button', {
        name: en ? 'Save personal details' : 'Guardar datos personales',
        exact: true,
      })
      .click();
    await expect(
      page.getByText(
        en ? 'Personal details saved.' : 'Datos personales guardados.',
        { exact: true },
      ),
    ).toBeVisible();
    expect(state.account.first_names).toBe('Ana Maria');
    for (const theme of ['dark', 'light']) {
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
      }, theme);
      for (const width of [320, 390, 768, 1440, 2560]) {
        await page.setViewportSize({ width, height: 1000 });
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          )
          .toBe(true);
        if (width === 390 || width === 1440)
          await page.screenshot({
            path: info.outputPath(`admin-profile-${theme}-${width}.png`),
            fullPage: true,
          });
      }
    }
    await header
      .getByRole('button', {
        name: en ? 'My notifications' : 'Mis notificaciones',
        exact: true,
      })
      .click();
    await expect(
      page.getByRole('heading', {
        name: en ? 'Your account notifications' : 'Notificaciones de tu cuenta',
      }),
    ).toBeVisible();
    await expect(
      page.getByText('Account notice', { exact: true }),
    ).toBeVisible();
    await page
      .getByRole('button', {
        name: en ? 'Preferences' : 'Preferencias',
        exact: true,
      })
      .click();
    const values = await page
      .locator('#notice-event option')
      .evaluateAll((nodes) =>
        nodes.map((node) => (node as HTMLOptionElement).value).filter(Boolean),
      );
    expect(values).toEqual([
      'market_open',
      'market_close',
      'market_schedule_changes',
    ]);
    await header
      .getByRole('button', {
        name: en ? 'My profile' : 'Mi perfil',
        exact: true,
      })
      .click();
    await page
      .getByRole('menuitem', {
        name: en ? 'View profile' : 'Ver perfil',
        exact: true,
      })
      .click();
    await page
      .getByRole('button', {
        name: en ? 'Sign out' : 'Cerrar sesión',
        exact: true,
      })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    expect(state.logout).toBe(1);
    expect(state.forbidden).toEqual([]);
  });
}

test('direct investment routes send an administrator back to administration before loading business data', async ({
  page,
}) => {
  const state = await fixture(page, ['administrator']);
  for (const path of [
    '/dashboard',
    '/markets',
    '/dashboard/premium',
    '/subscription/success',
    '/subscription/cancel',
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(
      page
        .getByRole('banner')
        .getByRole('button', { name: 'Mi perfil', exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Nueva Orden', { exact: true })).toHaveCount(0);
  }
  await page.goto('/');
  await expect(
    page
      .getByRole('banner')
      .getByRole('link', { name: 'Administración', exact: true }),
  ).toHaveAttribute('href', '/admin');
  expect(state.forbidden).toEqual([]);
});

test('an investor with an admin-looking email stays in the investment workspace and cannot mount administration', async ({
  page,
}) => {
  await fixture(page, ['investor'], 'admin@example.com');
  let adminReads = 0;
  await page.route('**/api/v1/admin/**', (route) => {
    adminReads++;
    return route.fulfill({ status: 403, json: {} });
  });
  await login(page, 'admin@example.com');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole('button', { name: 'Nueva Orden', exact: true }),
  ).toBeVisible();
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(adminReads).toBe(0);
});

test('an explicitly assigned investor role retains investment access alongside administration', async ({
  page,
}) => {
  await fixture(page, ['administrator', 'investor']);
  await page.goto('/admin');
  await page
    .getByRole('link', { name: 'Ir a mi espacio de inversión', exact: true })
    .click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole('button', { name: 'Nueva Orden', exact: true }),
  ).toBeVisible();
});
