import { expect, test } from '@playwright/test';

for (const locale of ['es', 'en'] as const)
  for (const theme of ['light', 'dark'] as const) {
    test(`intereses profesionales del comisionista ${locale}/${theme}`, async ({
      page,
    }, info) => {
      await page.addInitScript(
        ({ locale, theme }) => {
          localStorage.setItem('acciones_ud_locale', locale);
          localStorage.setItem('acciones_ud_theme', theme);
        },
        { locale, theme },
      );
      await page.route('**/api/**', (route) =>
        route.fulfill({ status: 401, json: { code: 'NOT_AUTHENTICATED' } }),
      );
      await page.route('**/api/v1/auth/interest-options', (route) =>
        route.fulfill({
          json: {
            markets: ['NASDAQ', 'NYSE'],
            sectors: ['Tecnología', 'Finanzas'],
          },
        }),
      );
      await page.goto('/registro/broker');
      for (const [name, value] of Object.entries({
        first_names: 'Ana',
        last_names: 'Ruiz',
        email: 'ana@example.org',
        phone: '+573001234567',
        password: 'Prueba123',
      }))
        await page.locator(`[name="${name}"]`).fill(value);
      await page.locator('select[name="country"]').selectOption('CO');
      const next = page.getByRole('button', {
        name: locale === 'es' ? 'Continuar' : 'Continue',
        exact: true,
      });
      await next.click();
      await page.locator('[name="firm_name"]').fill('Firma Uno');
      await page.locator('[name="license_number"]').fill('LIC-24');
      await next.click();
      const preferences = page.getByRole('group', {
        name:
          locale === 'es'
            ? 'Intereses profesionales'
            : 'Professional interests',
        exact: true,
      });
      await expect(preferences).toBeVisible();
      await expect(preferences.getByRole('radiogroup')).toHaveCount(0);
      await expect(
        preferences.locator(
          '[name="investor_level"], [name="broker_requested"], [name="premium_requested"]',
        ),
      ).toHaveCount(0);
      await preferences
        .getByRole('button', { name: 'NASDAQ', exact: true })
        .click();
      await preferences
        .getByRole('button', { name: 'Tecnología', exact: true })
        .click();
      await preferences.locator('[name="monthly_report"]').check();
      for (const width of [320, 390, 768, 1440, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          )
          .toBe(true);
        for (const control of await preferences.getByRole('button').all()) {
          const box = await control.boundingBox();
          if (box) {
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
          }
        }
        if ([390, 1440].includes(width)) {
          await page.evaluate(() =>
            window.scrollTo({ top: 0, behavior: 'instant' }),
          );
          await page.screenshot({
            path: info.outputPath(`broker-interests-${width}.png`),
            fullPage: true,
          });
        }
      }
      await next.click();
      await page
        .getByRole('button', {
          name: locale === 'es' ? 'Atrás' : 'Back',
          exact: true,
        })
        .click();
      await expect(
        preferences.getByRole('button', { name: 'NASDAQ', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
      await expect(
        preferences.locator('[name="monthly_report"]'),
      ).toBeChecked();
    });
  }

for (const broker of [false, true]) {
  test(
    'registro de ' + (broker ? 'comisionista' : 'inversionista'),
    async ({ page }) => {
      const suffix = broker ? '/broker' : '';
      const path = '/api/v1/auth/register' + suffix;
      const status = broker ? 'pending_broker_activation' : 'active';
      const expected = {
        first_names: 'María Elena',
        last_names: 'Ruiz',
        email: 'maria@example.org',
        phone: '+573001234567',
        country: 'CO',
        password: 'Prueba123',
        terms_accepted: true,
        monthly_report: broker,
        interests: broker ? ['NASDAQ', 'Tecnología'] : [],
        investor_level: null,
        broker_requested: false,
        premium_requested: false,
        ...(broker ? { firm_name: 'Firma Uno', license_number: 'LIC-24' } : {}),
      };
      let attempts = 0;
      let verified = false;
      let submissions = 0;
      let respondToKyc!: () => void;
      const kycResponse = new Promise<void>((resolve) => {
        respondToKyc = resolve;
      });
      await page.route('**/api/v1/**', (route) =>
        route.fulfill({
          status: 503,
          json: { code: 'TEST_ENDPOINT_UNAVAILABLE' },
        }),
      );
      await page.route('**/api/v1/users/me', (route) =>
        route.fulfill({
          json: {
            user_id: 'd24ad783-9929-4706-9055-70937decb770',
            first_names: expected.first_names,
            last_names: expected.last_names,
            email: expected.email,
            phone: expected.phone,
            country: expected.country,
            account_status: status,
            registered_at: '2026-11-01T12:00:00Z',
            is_premium: false,
            roles: broker ? [] : ['investor'],
            kyc_status: null,
            kyc_status_unavailable: false,
            interests: [],
            investor_level: null,
            mfa_enrolled: true,
          },
        }),
      );
      await page.route('**/api/v1/kyc/status', (route) =>
        route.fulfill({ json: { has_account: false, status: null } }),
      );
      await page.route('**/api/v1/auth/interest-options', (route) =>
        route.fulfill({
          json: { markets: ['NASDAQ'], sectors: ['Tecnología'] },
        }),
      );
      await page.route('**/api/v1/kyc/account', async (route) => {
        expect(verified).toBe(true);
        expect(route.request().postDataJSON()).toMatchObject({
          identity: {
            given_name: expected.first_names,
            family_name: expected.last_names,
            country_of_citizenship: 'COL',
            country_of_tax_residence: 'COL',
            tax_id: '2518370496',
            funding_source: ['employment_income', 'savings'],
          },
          contact: {
            email_address: expected.email,
            phone_number: expected.phone,
            country: 'COL',
            state: 'Antioquia',
            city: 'Medellin',
            street_address: ['Carrera José María 10'],
          },
          agreements: {
            customer_agreement: true,
            account_agreement: false,
            margin_agreement: false,
          },
        });
        submissions++;
        await kycResponse;
        return route.fulfill({
          status: 422,
          json: { code: 'ALPACA_REJECTED' },
        });
      });
      await page.route('**/api/v1/auth/login', async (route) => {
        expect(attempts).toBe(2);
        expect(route.request().postDataJSON()).toEqual({
          email: expected.email,
          password: expected.password,
        });
        await route.fulfill({
          json: {
            mfa_token: 'challenge',
            mfa_expires_at: new Date(Date.now() + 300000).toISOString(),
            totp_enrollment: {
              secret: 'SETUPKEY',
              otpauth_uri: 'otpauth://totp/test',
            },
          },
        });
      });
      await page.route('**/api/v1/auth/mfa/verify', async (route) => {
        const body = route.request().postDataJSON();
        if (body.code === '000000')
          return route.fulfill({ status: 401, json: { code: 'MFA_FAILED' } });
        expect(body).toEqual({ mfa_token: 'challenge', code: '012345' });
        verified = true;
        await route.fulfill({
          json: {
            user: {
              user_id: 'd24ad783-9929-4706-9055-70937decb770',
              email: expected.email,
              account_status: status,
            },
            recovery_codes: ['XYZ1234567'],
            recovery_codes_remaining: null,
          },
        });
      });
      await page.route('**' + path, async (route) => {
        expect(route.request().method()).toBe('POST');
        expect(route.request().postDataJSON()).toEqual(expected);
        attempts++;
        await route.fulfill(
          attempts === 1
            ? { status: 409, json: { code: 'EMAIL_ALREADY_REGISTERED' } }
            : {
                status: 201,
                json: {
                  user_id: 'd24ad783-9929-4706-9055-70937decb770',
                  account_status: status,
                },
              },
        );
      });
      await page.goto('/registro');
      if (broker)
        await page
          .getByRole('link', { name: 'Comisionista', exact: true })
          .click();
      await expect(page).toHaveURL(new RegExp('/registro' + suffix + '$'));
      for (const key of [
        'first_names',
        'last_names',
        'email',
        'phone',
        'password',
      ] as const) {
        await page.locator('[name="' + key + '"]').fill(expected[key]);
      }
      await page.locator('select[name="country"]').selectOption('CO');
      const next = page.getByRole('button', { name: 'Continuar', exact: true });
      await next.click();
      await page.getByRole('button', { name: 'Atrás' }).click();
      await expect(page.locator('[name="email"]')).toHaveValue(expected.email);
      await next.click();
      if (broker) {
        await page.getByLabel('Nombre de la firma').fill('Firma Uno');
        await page.getByLabel('Número de licencia profesional').fill('LIC-24');
        await next.click();
        await expect(page.getByRole('radiogroup')).toHaveCount(0);
        await expect(
          page.locator('[name="premium_requested"], [name="broker_requested"]'),
        ).toHaveCount(0);
        await page.getByRole('button', { name: 'NASDAQ', exact: true }).click();
        await page
          .getByRole('button', { name: 'Tecnología', exact: true })
          .click();
        await page.getByLabel('Recibir el informe mensual').check();
      }
      await next.click();
      if (!broker) {
        await page
          .getByLabel('Tipo de identificación fiscal')
          .selectOption('COL_NIT');
        for (const [key, value] of Object.entries({
          date_of_birth: '1990-01-01',
          tax_id: '2518370496',
          street_address: 'Carrera José María 10',
          postal_code: '110111',
        }))
          await page.locator('[name="' + key + '"]').fill(value);
        const region = page.getByRole('combobox', {
          name: 'Departamento, estado o provincia',
        });
        const city = page.getByRole('combobox', {
          name: 'Ciudad',
          exact: true,
        });
        await region.selectOption('ANT');
        await city.selectOption('Medellín');
        await next.click();
        for (const [key, value] of Object.entries({
          employment_status: 'employed',
          annual_income_range: 'RANGE_1',
          total_net_worth_range: 'RANGE_2',
          liquid_net_worth_range: 'RANGE_1',
        }))
          await page.locator('[name="' + key + '"]').selectOption(value);
        await page.getByRole('checkbox', { name: 'Salario' }).check();
        await page.getByRole('checkbox', { name: 'Ahorros' }).check();
        await next.click();
        for (const key of [
          'is_control_person',
          'is_affiliated_exchange_or_finra',
          'is_politically_exposed',
          'immediate_family_exposed',
        ])
          await page.locator('[name="' + key + '"]').selectOption('no');
        await page
          .getByRole('button', { name: 'Leer acuerdo', exact: true })
          .nth(1)
          .click();
        const agreement = page.getByRole('dialog', {
          name: 'Acuerdo de Custodia y Liquidación de Cuenta',
        });
        await expect(agreement).toBeVisible();
        await agreement
          .getByRole('button', { name: 'Cerrar acuerdo', exact: true })
          .click();
        await expect(
          page.getByLabel('Acepto el acuerdo de cuenta'),
        ).not.toBeChecked();
        await expect(
          page.getByLabel('Acepto el acuerdo de margen'),
        ).not.toBeChecked();
        await page.getByLabel('Acepto el acuerdo de cliente').check();
      }
      const submit = page.getByRole('button', {
        name: broker
          ? 'Solicitar registro de comisionista'
          : 'Crear cuenta de inversionista',
      });
      await submit.click();
      expect(attempts).toBe(0);
      await page.getByLabel('Acepto los términos').check();
      await submit.click();
      await expect(page.getByRole('main').getByRole('alert')).toContainText(
        'Ya existe una cuenta',
      );
      await submit.click();
      await expect(
        page.getByRole('status').filter({
          hasText: broker ? 'pendiente de activación' : 'está activa',
        }),
      ).toBeVisible();
      expect(attempts).toBe(2);
      const code = page.getByLabel('Código del autenticador');
      await code.fill('000000');
      await page
        .getByRole('button', { name: 'Verificar', exact: true })
        .click();
      await expect(page.getByRole('main').getByRole('alert')).toContainText(
        'La verificación falló',
      );
      await code.fill('012345');
      await page
        .getByRole('button', { name: 'Verificar', exact: true })
        .click();
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByText('XYZ1234567')).toBeVisible();
      if (!broker) {
        await expect.poll(() => submissions).toBe(1);
        await expect(
          page.getByText('Estamos enviando tu solicitud KYC al custodio.'),
        ).toBeVisible();
      }
      respondToKyc();
      await page.getByRole('button', { name: 'Continuar al panel' }).click();
      await expect(page.getByText('XYZ1234567')).toHaveCount(0);
      if (!broker) {
        await expect(
          page.getByRole('button', { name: /Completar Trámite KYC/ }),
        ).toBeVisible();
      }
      await expect(page).toHaveURL(/\/dashboard$/);
      expect(submissions).toBe(broker ? 0 : 1);
      expect(attempts).toBe(2);
    },
  );
}
