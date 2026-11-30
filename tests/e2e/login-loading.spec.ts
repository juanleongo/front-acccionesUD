import { expect, test } from '@playwright/test';
import { checkLayout } from '../fixtures/responsive-layout';

for (const locale of ['es', 'en']) {
  test(`login y MFA muestran espera real del servidor (${locale})`, async ({
    page,
  }, info) => {
    await page.addInitScript(
      (locale) => localStorage.setItem('acciones_ud_locale', locale),
      locale,
    );
    let releaseLogin!: () => void;
    let releaseMfa!: () => void;
    const loginGate = new Promise<void>((resolve) => {
      releaseLogin = resolve;
    });
    const mfaGate = new Promise<void>((resolve) => {
      releaseMfa = resolve;
    });
    await page.route('**/api/v1/auth/login', async (route) => {
      await loginGate;
      await route.fulfill({
        json: {
          mfa_token: 'test-challenge',
          mfa_expires_at: new Date(Date.now() + 600000).toISOString(),
          totp_enrollment: null,
        },
      });
    });
    await page.route('**/api/v1/auth/mfa/verify', async (route) => {
      await mfaGate;
      await route.fulfill({ status: 401, json: { code: 'UNAUTHORIZED' } });
    });
    await page.goto('/login');
    await page
      .getByLabel(locale === 'es' ? 'Correo electrónico' : 'Email address', {
        exact: true,
      })
      .fill('example@example.test');
    await page
      .getByLabel(locale === 'es' ? 'Contraseña' : 'Password', { exact: true })
      .fill('TestPassword123');
    await page
      .getByRole('button', {
        name: locale === 'es' ? 'Iniciar sesión' : 'Sign in',
        exact: true,
      })
      .click();
    await expect(page.getByRole('status')).toContainText(
      locale === 'es' ? 'Validando tus datos' : 'Checking your details',
    );
    await expect(page.locator('form')).toHaveCount(0);
    for (const theme of ['light', 'dark']) {
      await page.evaluate((theme) => {
        document.documentElement.dataset.theme = theme;
      }, theme);
      for (const width of [320, 390, 768, 1440, 2560]) {
        await page.setViewportSize({ width, height: 1000 });
        await checkLayout(page, `login-loading-${theme}-${width}`, info);
      }
      await page.screenshot({ path: info.outputPath(`loading-${theme}.png`) });
    }
    releaseLogin();
    const code = page.getByLabel(
      locale === 'es' ? 'Código del autenticador' : 'Authenticator code',
      { exact: true },
    );
    await code.fill('123456');
    await code.press('Enter');
    await expect(page.getByRole('status')).toContainText(
      locale === 'es' ? 'Verificando tu código' : 'Verifying your code',
    );
    await expect(page.locator('form')).toHaveCount(0);
    releaseMfa();
    await expect(page.locator('main').getByRole('alert')).toBeVisible();
    await expect(code).toBeVisible();
  });
}
