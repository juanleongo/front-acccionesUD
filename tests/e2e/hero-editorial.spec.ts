import { expect, test } from '@playwright/test';
import { accountFixture } from '../fixtures/account';

for (const locale of ['es', 'en'] as const)
  for (const theme of ['light', 'dark'] as const) {
    test(`hero y cabecera ${locale}/${theme}: lectura, navegación y movimiento reducido`, async ({
      page,
    }, info) => {
      const errors: string[] = [];
      const privateReads: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(
        ({ locale, theme }) => {
          localStorage.setItem('acciones_ud_locale', locale);
          localStorage.setItem('acciones_ud_theme', theme);
        },
        { locale, theme },
      );
      await page.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname;
        if (/\/wallet|\/orders|\/subscriptions|\/instruments\//.test(path))
          privateReads.push(path);
        return route.fulfill({
          status: 401,
          json: { code: 'NOT_AUTHENTICATED' },
        });
      });
      await page.route('https://www.tradingview-widget.com/**', (route) =>
        route.abort(),
      );
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      const hero = page.locator('section[aria-labelledby="hero-title"]');
      const header = page.getByRole('banner');
      const title = hero.getByRole('heading', { level: 1 });
      const editorial =
        (await hero.getAttribute('data-hero-variant')) === 'editorial';
      await expect(title).toBeVisible();
      if (editorial) {
        await expect(title).toHaveText(
          locale === 'es'
            ? 'De mirar la bolsa a operar en ella.'
            : 'From watching stocks to trading them.',
        );
        await expect(hero).not.toContainText(
          /\$\d|\+\d|Mercado en vivo|Live market/,
        );
        await expect(hero.locator('a[href="#acciones"]')).toHaveCount(1);
      } else {
        await expect(hero.locator('img')).toHaveAttribute('src', /market-life/);
      }
      const viewports = [320, 390, 768, 1100, 1440, 1537, 1600, 1920, 2560].map(
        (width) => ({ width, height: 1000 }),
      );
      viewports.push(
        { width: 1280, height: 600 },
        { width: 1334, height: 600 },
        { width: 1366, height: 620 },
        { width: 1366, height: 768 },
        { width: 1440, height: 700 },
        { width: 1600, height: 800 },
        { width: 1920, height: 1080 },
      );
      for (const { width, height } of viewports) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() =>
          window.scrollTo({ top: 0, behavior: 'instant' }),
        );
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          )
          .toBe(true);
        const titleBox = (await title.boundingBox())!;
        const headerBox = (await header.boundingBox())!;
        expect(titleBox.x).toBeGreaterThanOrEqual(0);
        expect(titleBox.x + titleBox.width).toBeLessThanOrEqual(width);
        expect(titleBox.y).toBeGreaterThanOrEqual(
          headerBox.y + headerBox.height,
        );
        expect(headerBox.x).toBeGreaterThanOrEqual(0);
        expect(headerBox.x + headerBox.width).toBeLessThanOrEqual(width);
        const menu = page.getByRole('button', {
          name: locale === 'es' ? 'Abrir menú' : 'Open menu',
          exact: true,
        });
        if (await menu.isVisible()) {
          await menu.click();
          const navigation = page.getByRole('navigation', {
            name: locale === 'es' ? 'Navegación principal' : 'Main navigation',
          });
          await expect(navigation).toBeVisible();
          const box = (await navigation.boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          await expect(
            header.getByRole('link', {
              name: locale === 'es' ? 'Iniciar sesión' : 'Sign in',
              exact: true,
            }),
          ).toBeVisible();
          await page
            .getByRole('button', {
              name: locale === 'es' ? 'Cerrar menú' : 'Close menu',
              exact: true,
            })
            .click();
        } else {
          const nav = page.locator('#main-navigation');
          const navBox = (await nav.boundingBox())!;
          const languageBox = (await header
            .getByRole('button', {
              name:
                locale === 'es'
                  ? 'Cambiar idioma a inglés'
                  : 'Switch language to Spanish',
              exact: true,
            })
            .boundingBox())!;
          expect(navBox.x + navBox.width).toBeLessThanOrEqual(languageBox.x);
          const lastLink = (await nav.getByRole('link').last().boundingBox())!;
          expect(lastLink.x + lastLink.width).toBeLessThanOrEqual(
            languageBox.x,
          );
        }
        if (editorial) {
          expect(
            await title.evaluate(
              (node) => getComputedStyle(node.parentElement!).animationName,
            ),
          ).toBe('none');
          await expect(hero.getByRole('list')).toContainText(
            locale === 'es' ? 'Cuentas protegidas' : 'Protected accounts',
          );
          const contentBoxes = await hero
            .locator(
              '[data-hero-content] > p, [data-hero-content] > h1, [data-hero-content] > ul',
            )
            .evaluateAll((nodes) =>
              nodes.map((node) => {
                const b = node.getBoundingClientRect();
                return { x: b.x, y: b.y, right: b.right, bottom: b.bottom };
              }),
            );
          const pillBoxes = await hero
            .locator('[data-hero-depth]:not([aria-hidden])')
            .evaluateAll((nodes) =>
              nodes
                .filter((node) => node.getBoundingClientRect().width > 0)
                .map((node) => {
                  const b = node.getBoundingClientRect();
                  return { x: b.x, y: b.y, right: b.right, bottom: b.bottom };
                }),
            );
          for (const [index, pill] of pillBoxes.entries()) {
            for (const content of contentBoxes)
              expect(
                pill.right <= content.x ||
                  pill.x >= content.right ||
                  pill.bottom <= content.y ||
                  pill.y >= content.bottom,
                `Decoration ${index} crosses hero content at ${width}x${height}`,
              ).toBe(true);
            expect(pill.x).toBeGreaterThanOrEqual(0);
            expect(pill.right).toBeLessThanOrEqual(width);
            expect(pill.y).toBeGreaterThanOrEqual(
              headerBox.y + headerBox.height,
            );
            for (const other of pillBoxes.slice(index + 1))
              expect(
                pill.right <= other.x ||
                  pill.x >= other.right ||
                  pill.bottom <= other.y ||
                  pill.y >= other.bottom,
              ).toBe(true);
          }
          if (width > 1184 && (width <= 1536 || height <= 832)) {
            const trust = (await hero.getByRole('list').boundingBox())!;
            expect(trust.height).toBeLessThanOrEqual(48);
            expect(trust.width).toBeLessThan(750);
          }
        }
        if (
          ([390, 1440, 2560].includes(width) && height === 1000) ||
          (width === 1334 && height === 600)
        )
          await page.screenshot({
            path: info.outputPath(`hero-${width}x${height}.png`),
            animations: 'disabled',
          });
      }
      if (editorial) {
        await hero
          .getByRole('link', {
            name:
              locale === 'es' ? 'Desliza para explorar' : 'Scroll to explore',
          })
          .click();
        await expect(page).toHaveURL(/#acciones$/);
        await expect(page.locator('#acciones')).toBeInViewport();
      }
      await page.route('**/api/v1/users/me', (route) =>
        route.fulfill({ json: accountFixture(['investor']) }),
      );
      await page.goto('/');
      await expect(
        header.getByRole('link', {
          name: locale === 'es' ? 'Ir al Dashboard' : 'Go to Dashboard',
          exact: true,
        }),
      ).toBeVisible();
      for (const width of [1537, 1920]) {
        await page.setViewportSize({ width, height: 1000 });
        const nav = (await page.locator('#main-navigation').boundingBox())!;
        const language = (await header
          .getByRole('button', {
            name:
              locale === 'es'
                ? 'Cambiar idioma a inglés'
                : 'Switch language to Spanish',
            exact: true,
          })
          .boundingBox())!;
        expect(nav.x + nav.width).toBeLessThanOrEqual(language.x);
      }
      expect(privateReads).toEqual([]);
      expect(errors).toEqual([]);
    });
  }

test('la profundidad responde al ratón y respeta el movimiento reducido', async ({
  page,
}, info) => {
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 401, json: { code: 'NOT_AUTHENTICATED' } }),
  );
  await page.route('https://www.tradingview-widget.com/**', (route) =>
    route.abort(),
  );
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('section[aria-labelledby="hero-title"]');
  test.skip(
    (await hero.getAttribute('data-hero-variant')) !== 'editorial',
    'La variante fotográfica conserva su hero.',
  );
  const card = hero.locator('[data-hero-depth="10"]');
  await info.attach('pointer-capabilities', {
    contentType: 'application/json',
    body: JSON.stringify(
      await page.evaluate(() => ({
        fine: matchMedia('(hover: hover) and (pointer: fine)').matches,
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        readyState: document.readyState,
      })),
    ),
  });
  let moves = 0;
  await expect
    .poll(async () => {
      // Keep moving while hydration completes instead of relying on one early event.
      await page.mouse.move(100 + (++moves % 2), 200, { steps: 2 });
      return card.evaluate((node) => (node as HTMLElement).style.translate);
    })
    .not.toMatch(/^(|0px(?: 0px)?)$/);
  const first = await card.evaluate(
    (node) => (node as HTMLElement).style.translate,
  );
  await page.mouse.move(1200, 500);
  await expect
    .poll(() => card.evaluate((node) => (node as HTMLElement).style.translate))
    .not.toBe(first);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() => card.evaluate((node) => (node as HTMLElement).style.translate))
    .toMatch(/^0px(?: 0px)?$/);
  await page.mouse.move(100, 200);
  await expect(card).toHaveCSS('animation-name', 'none');
  await expect
    .poll(() => card.evaluate((node) => (node as HTMLElement).style.translate))
    .toMatch(/^0px(?: 0px)?$/);
});
