import { expect, test } from '@playwright/test';
import { installResponsiveFixtures } from '../fixtures/responsive';

for (const locale of ['es', 'en'] as const) {
  test(`notifications preserve saved preferences and fit each workspace (${locale})`, async ({
    page,
  }) => {
    const en = locale === 'en';
    await page.addInitScript((value) => {
      localStorage.setItem('acciones_ud_locale', value);
      localStorage.setItem('acciones_ud_theme', 'light');
    }, locale);
    await installResponsiveFixtures(page, false);
    let writes = 0;
    await page.route('**/api/v1/notifications**', (route) =>
      route.fulfill({
        json: [
          {
            id: 'notice-1',
            event_type: 'order_executions',
            created_at: '2026-11-30T15:00:00Z',
            payload: {
              symbol: 'AAPL',
              amount: '98.04',
              currency: 'USD',
              status: 'filled',
            },
          },
        ],
      }),
    );
    await page.route('**/api/v1/users/preferences/channels', (route) => {
      if (route.request().method() !== 'GET') writes++;
      return route.fulfill({
        json: {
          preferences: [
            { event_type: 'market_open', channel: 'in_app', enabled: true },
          ],
        },
      });
    });
    await page.route('**/api/v1/users/me/telegram', (route) =>
      route.fulfill({ json: { chat_id: null } }),
    );
    await page.goto('/dashboard');
    await page
      .getByRole('button', {
        name: en ? 'Open notifications' : 'Abrir notificaciones',
        exact: true,
      })
      .click();
    await expect(
      page.getByRole('heading', {
        name: en ? 'Notification center' : 'Centro de notificaciones',
      }),
    ).toBeVisible();
    await expect(
      page.locator('article > p').filter({ hasText: /^AAPL$/ }),
    ).toBeVisible();
    const from = page.getByRole('button', {
      name: en ? 'Choose date: From' : 'Elegir fecha: Desde',
      exact: true,
    });
    await from.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    for (const width of [320, 390, 1440, 2560]) {
      await page.setViewportSize({ width, height: 1000 });
      const calendar = page.getByRole('dialog');
      await expect
        .poll(async () => {
          const box = await calendar.boundingBox();
          return Boolean(box && box.x >= 0 && box.x + box.width <= width);
        })
        .toBe(true);
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        )
        .toBe(true);
    }
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', {
        name: en ? 'Preferences' : 'Preferencias',
        exact: true,
      })
      .click();
    const email = page.getByRole('checkbox', {
      name: en ? 'Email' : 'Correo',
      exact: true,
    });
    await expect(email).toBeVisible();
    const saved = page.getByRole('region', {
      name: en ? 'Active preferences' : 'Preferencias activas',
    });
    await expect(saved).not.toContainText(en ? 'Email' : 'Correo');
    await email.check();
    await expect(
      page.getByText(en ? /1 unsaved change/ : /1 cambio pendiente/),
    ).toBeVisible();
    await expect(saved).not.toContainText(en ? 'Email' : 'Correo');
    for (const theme of ['light', 'dark']) {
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
            path: `test-results/notifications-${locale}-${theme}-${width}.png`,
            fullPage: true,
          });
      }
    }
    expect(writes).toBe(0);
  });

  test(`announcement review fits mobile and never sends without confirmation (${locale})`, async ({
    page,
  }) => {
    const en = locale === 'en';
    await page.addInitScript((value) => {
      localStorage.setItem('acciones_ud_locale', value);
      localStorage.setItem('acciones_ud_theme', 'light');
    }, locale);
    await installResponsiveFixtures(page, false, ['administrator']);
    let writes = 0;
    await page.route('**/api/v1/admin/notifications', (route) => {
      writes++;
      return route.fulfill({ status: 503, json: {} });
    });
    await page.goto('/admin');
    await page
      .getByRole('button', {
        name: en ? 'Send announcements' : 'Enviar comunicados',
        exact: true,
      })
      .click();
    const review = page.getByRole('button', {
      name: en ? 'Review send' : 'Revisar envío',
      exact: true,
    });
    await expect(review).toBeVisible();
    await page.locator('#notification-target').selectOption('all-users');
    await page.locator('#notification-title').fill('Maintenance notice');
    await page
      .locator('#notification-message')
      .fill('A reviewed announcement for the integration test.');
    await page.locator('#notification-totp').fill('123456');
    await review.click();
    const dialog = page.getByRole('dialog', {
      name: en ? 'Confirm send' : 'Confirma el envío',
    });
    await expect(dialog).toBeVisible();
    for (const theme of ['light', 'dark']) {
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
        const box = (await dialog.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        await expect(
          dialog.getByRole('button', {
            name: en ? 'Confirm send' : 'Confirmar envío',
            exact: true,
          }),
        ).toBeVisible();
        if (width === 390 || width === 1440)
          await page.screenshot({
            path: `test-results/announcement-${locale}-${theme}-${width}.png`,
            fullPage: true,
          });
      }
    }
    const edit = dialog.getByRole('button', {
      name: en ? 'Back to editing' : 'Volver a editar',
      exact: true,
    });
    await expect(edit).toBeEnabled();
    if (en) await page.keyboard.press('Escape');
    else await edit.click();
    await expect(dialog).not.toBeVisible();
    await expect(page.locator('#notification-title')).toHaveValue(
      'Maintenance notice',
    );
    expect(writes).toBe(0);
  });
}
