import { test, expect } from '@playwright/test';
test('la cabecera enlaza al ingreso y al registro móvil', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('acciones_ud_locale', 'es'),
  );
  await page.route('**/api/**', (route) =>
    route.fulfill({
      status: 401,
      json: { code: 'NOT_AUTHENTICATED' },
    }),
  );
  await page.goto('/');
  await page
    .getByRole('banner')
    .getByRole('link', { name: 'Iniciar sesión', exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await page
    .getByRole('navigation', { name: 'Navegación principal' })
    .getByRole('link', { name: 'Abrir cuenta de práctica' })
    .click();
  await expect(page).toHaveURL(/\/registro$/);
});
