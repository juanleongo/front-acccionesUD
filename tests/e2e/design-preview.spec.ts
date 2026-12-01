import { expect, test } from '@playwright/test';

test('redirige la antigua vista previa al dashboard', async ({ page }) => {
  await page.route('**/api/v1/**', (route) =>
    route.fulfill({ status: 401, json: { code: 'NOT_AUTHENTICATED' } }),
  );
  await page.goto('/vista-previa');
  await expect(page).toHaveURL(/\/dashboard$/);
});
