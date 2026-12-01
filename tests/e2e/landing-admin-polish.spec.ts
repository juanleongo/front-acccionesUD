import { expect, test, type Page } from '@playwright/test';
import { installResponsiveFixtures } from '../fixtures/responsive';

async function fitsViewport(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}

for (const locale of ['es', 'en'] as const) {
  const es = locale === 'es';
  test(`portada limpia y regreso flotante desde el primer desplazamiento (${locale})`, async ({
    page,
  }, testInfo) => {
    await installResponsiveFixtures(page, false);
    await page.addInitScript((value) => {
      localStorage.setItem('acciones_ud_locale', value);
      localStorage.setItem(
        'acciones_ud_theme',
        value === 'es' ? 'light' : 'dark',
      );
    }, locale);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const hero = page.locator('section[aria-labelledby="hero-title"]');
    await expect(hero.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(
      hero.locator('a[href="/login"], a[href="/registro"]'),
    ).toHaveCount(0);
    await expect(hero.getByRole('button')).toHaveCount(0);
    await expect(hero).not.toContainText(
      /Simulación bursátil profesional|Real-time professional stock/,
    );
    await expect(
      page.getByText(
        /Perfiles, licencias y resultados de demostración|Profiles, licenses and demo results/,
      ),
    ).toHaveCount(0);
    await expect(
      page.getByText(
        /Mensual y anual: mismas herramientas|Monthly and annual: same Premium/,
      ),
    ).toHaveCount(0);
    await expect(
      page.getByText(
        /Entorno educativo de simulación|Educational simulation environment/,
      ),
    ).toHaveCount(0);
    const carousel = page.locator('#comisionistas');
    await expect(
      carousel.getByRole('button', {
        name: /Pausar|Pause|Anterior|Previous|Siguiente|Next/,
      }),
    ).toHaveCount(0);
    const top = page.getByRole('button', {
      name: es ? 'Volver arriba' : 'Back to top',
      exact: true,
    });
    for (const width of [320, 390, 768, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() =>
        window.scrollTo({ top: 0, behavior: 'instant' }),
      );
      await expect(top).toHaveCount(0);
      await page.evaluate(() =>
        window.scrollTo({ top: 1, behavior: 'instant' }),
      );
      await expect(top).toBeVisible();
      const rect = await top.boundingBox();
      expect(rect!.x).toBeGreaterThan(width - 110);
      expect(rect!.x + rect!.width).toBeLessThanOrEqual(width);
      expect(
        await page
          .locator('footer')
          .last()
          .evaluate((el) => el.getBoundingClientRect().top),
      ).toBeGreaterThan(900);
      await fitsViewport(page);
      await top.click();
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
      await expect(top).toHaveCount(0);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await carousel.scrollIntoViewIfNeeded();
    const dots = carousel.getByRole('group', {
      name: es ? 'Diapositivas de comisionistas' : 'Broker slides',
    });
    const center = await dots.boundingBox();
    const section = await carousel.boundingBox();
    expect(
      Math.abs(center!.x + center!.width / 2 - section!.x - section!.width / 2),
    ).toBeLessThan(3);
    await page.screenshot({
      path: testInfo.outputPath(`landing-${locale}.png`),
      animations: 'disabled',
    });
  });

  test(`administración: perfil por menú y auditoría en ventana sin agrandar filas (${locale})`, async ({
    page,
  }, testInfo) => {
    await installResponsiveFixtures(page, false, ['administrator']);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const actor = '00000000-0000-4000-8000-000000000001';
    const target = '62598f2e-8e04-4f50-8461-583c3c76ab6d';
    const instant = '2026-11-30T15:00:00Z';
    const payload = {
      title: 'Aviso de prueba',
      channels: ['email', 'in_app', 'telegram'],
      deliveries: {
        email: { sent: 1, failed: 0, pending: 0 },
        in_app: { sent: 1, failed: 0, pending: 0 },
        telegram: { sent: 0, failed: 1, pending: 0 },
      },
      recipients: 1,
      target_user_id: target,
    };
    await page.route('**/api/v1/admin/audit-log**', (route) =>
      route.fulfill({
        json: {
          items: [
            {
              id: 'audit-1',
              actor_user_id: actor,
              action: 'admin_notification_sent',
              target_type: 'notification',
              target_id: target,
              payload,
              occurred_at: instant,
            },
          ],
          total: 1,
          offset: 0,
          limit: 50,
        },
      }),
    );
    await page.route('**/api/v1/admin/audit-trail**', (route) =>
      route.fulfill({
        json: {
          items: [
            {
              source: 'admin',
              event_id: 'audit-1',
              occurred_at: instant,
              actor_type: 'admin',
              actor_id: actor,
              subject_user_id: target,
              action: 'admin_notification_sent',
              entity_type: 'notification',
              entity_id: target,
              from_state: null,
              to_state: null,
              details: payload,
            },
          ],
          next_cursor: null,
        },
      }),
    );
    let logouts = 0;
    await page.route('**/api/v1/auth/logout', (route) => {
      logouts++;
      return route.fulfill({ status: 204 });
    });
    await page.addInitScript((value) => {
      localStorage.setItem('acciones_ud_locale', value);
      localStorage.setItem(
        'acciones_ud_theme',
        value === 'es' ? 'dark' : 'light',
      );
    }, locale);
    await page.goto('/admin');
    const profile = page.getByRole('button', {
      name: es ? 'Mi perfil' : 'My profile',
      exact: true,
    });
    await expect(profile).toBeVisible();
    await expect(
      page.getByText(es ? 'ADMINISTRADOR' : 'ADMINISTRATOR', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(
        /Portal de Control Institucional|Institutional Control Portal/,
      ),
    ).toHaveCount(0);
    await profile.hover();
    await expect(page.getByRole('menu')).toBeVisible();
    await expect(
      page.getByRole('heading', {
        name: es ? 'Indicadores de actividad' : 'Activity indicators',
      }),
    ).toBeVisible();
    await page
      .getByRole('menuitem', { name: es ? 'Ver perfil' : 'View profile' })
      .click();
    await expect(
      page.getByRole('heading', {
        name: es ? 'Mi perfil' : 'My profile',
        exact: true,
      }),
    ).toBeVisible();
    await profile.focus();
    await profile.press('ArrowDown');
    await expect(page.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(profile).toBeFocused();
    await expect(page.getByRole('menu')).toHaveCount(0);

    for (const tab of [
      es ? 'Bitácora de Auditoría' : 'Audit Log',
      es ? 'Auditoría consolidada' : 'Consolidated audit',
    ]) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      const trigger = page
        .locator('main')
        .getByRole('button', {
          name: es ? 'Ver detalle' : 'View details',
          exact: true,
        })
        .first();
      await expect(trigger).toBeVisible();
      const row = trigger.locator('xpath=ancestor::tr');
      for (const width of [320, 390, 768, 1440, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        await trigger.scrollIntoViewIfNeeded();
        const before = await row.boundingBox();
        await trigger.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        const box = await dialog.boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.width).toBeLessThanOrEqual(width);
        expect(box!.height).toBeLessThanOrEqual(900);
        const after = await row.boundingBox();
        expect(after!.height).toBeCloseTo(before!.height, 0);
        const delivery = dialog.getByRole('table', {
          name: es ? 'Entregas por canal' : 'Delivery by channel',
          exact: true,
        });
        await expect(delivery).toHaveCount(1);
        await expect(delivery.getByRole('row')).toHaveCount(4);
        await expect(
          delivery.getByRole('columnheader', {
            name: es ? 'Fallidos' : 'Failed',
            exact: true,
          }),
        ).toHaveCount(1);
        await expect(
          dialog.getByText(target, { exact: true }).first(),
        ).toBeVisible();
        await expect(dialog.locator('pre')).toHaveCount(0);
        await fitsViewport(page);
        if (width === 390 || width === 1440)
          await dialog.screenshot({
            path: testInfo.outputPath(`${tab}-${width}.png`),
            animations: 'disabled',
          });
        await page.keyboard.press('Escape');
        await expect(dialog).toHaveCount(0);
        await expect(trigger).toBeFocused();
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.evaluate(() =>
        window.scrollTo({ top: 0, behavior: 'instant' }),
      );
    }
    await page.setViewportSize({ width: 320, height: 900 });
    await profile.click();
    await expect(page.getByRole('menu')).toBeVisible();
    const menu = await page.getByRole('menu').boundingBox();
    expect(menu!.x).toBeGreaterThanOrEqual(0);
    expect(menu!.x + menu!.width).toBeLessThanOrEqual(320);
    await page
      .getByRole('menuitem', { name: es ? 'Cerrar sesión' : 'Sign out' })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    expect(logouts).toBe(1);
    expect(errors).toEqual([]);
  });
}
