import { expect, test } from '@playwright/test';
import { checkLayout } from '../fixtures/responsive-layout';
import { installPremiumFixtures } from '../fixtures/premium';

for (const locale of ['es', 'en'])
  for (const theme of ['light', 'dark']) {
    test(`public pricing ${locale}/${theme}: clear costs, real capabilities and responsive navigation`, async ({
      page,
    }, info) => {
      const privatePlans: string[] = [];
      const checkout: string[] = [];
      await page.addInitScript(
        ({ locale, theme }) => {
          localStorage.setItem('acciones_ud_locale', locale);
          localStorage.setItem('acciones_ud_theme', theme);
        },
        { locale, theme },
      );
      await page.route('**/api/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.includes('/subscriptions/plans')) privatePlans.push(path);
        if (path.includes('/subscriptions/checkout')) checkout.push(path);
        await route.fulfill({
          status: 401,
          json: { code: 'NOT_AUTHENTICATED' },
        });
      });
      await page.route('https://www.tradingview-widget.com/**', (route) =>
        route.abort(),
      );
      await page.goto('/');
      const pricing = page.getByRole('region', {
        name:
          locale === 'es'
            ? 'Empieza a tu ritmo. Amplía tus posibilidades.'
            : 'Start at your own pace. Expand your possibilities.',
      });
      await expect(pricing).toBeVisible();
      await expect(pricing.locator('[data-plan]')).toHaveCount(3);
      await expect(
        pricing.locator('[data-plan="standard"] strong').first(),
      ).toHaveText('0');
      await expect(pricing.locator('[data-plan="monthly"]')).toContainText(
        '12',
      );
      await expect(pricing.locator('[data-plan="annual"]')).toContainText(
        '120',
      );
      await expect(pricing.locator('[data-plan="annual"]')).toContainText(
        '24 USD',
      );
      await expect(pricing.locator('[data-plan="annual"]')).toContainText(
        '10 USD',
      );
      await expect(
        page.getByText(/Precios de referencia en USD|Reference prices in USD/),
      ).toHaveCount(0);
      for (const plan of ['monthly', 'annual']) {
        const card = pricing.locator(`[data-plan="${plan}"]`);
        await expect(card).toContainText('20');
        await expect(card).toContainText('50');
        await expect(card.getByRole('link')).toHaveAttribute('href', '/login');
      }
      await expect(
        pricing.locator('[data-plan="standard"]').getByRole('link'),
      ).toHaveAttribute('href', '/registro');
      for (const width of [320, 390, 768, 1100, 1440, 1600, 2560]) {
        await page.setViewportSize({ width, height: 1000 });
        await checkLayout(page, `pricing-${locale}-${theme}-${width}`, info);
        const carousel = page.locator('#comisionistas');
        const dots = carousel.getByRole('group', {
          name:
            locale === 'es' ? 'Diapositivas de comisionistas' : 'Broker slides',
        });
        const sectionBox = (await carousel.boundingBox())!;
        const dotsBox = (await dots.boundingBox())!;
        expect(
          Math.abs(
            sectionBox.x + sectionBox.width / 2 - dotsBox.x - dotsBox.width / 2,
          ),
        ).toBeLessThan(2);

        if (width > 800) {
          const positions = await pricing
            .locator('[data-price-block]')
            .evaluateAll((nodes) =>
              nodes.map((node) => node.getBoundingClientRect().top),
            );
          expect(Math.max(...positions) - Math.min(...positions)).toBeLessThan(
            2,
          );
        }
        if (width === 390 || width === 1440) {
          await page.setViewportSize({
            width,
            height: width === 1440 ? 1700 : 1100,
          });
          await carousel.evaluate((node) =>
            window.scrollTo({
              top: node.getBoundingClientRect().top + window.scrollY - 104,
              behavior: 'instant',
            }),
          );
          await page.screenshot({
            path: info.outputPath(`carousel-${width}.png`),
            animations: 'disabled',
          });
          await pricing.evaluate((node) =>
            window.scrollTo({
              top: node.getBoundingClientRect().top + window.scrollY - 104,
              behavior: 'instant',
            }),
          );
          await page.screenshot({
            path: info.outputPath(`pricing-${width}.png`),
            animations: 'disabled',
          });
        }
        const menu = page.locator(
          'header button[aria-controls="main-navigation"]',
        );
        if (await menu.isVisible()) await menu.click();
        else {
          const navigation = await page
            .locator('#main-navigation')
            .boundingBox();
          const language = await page
            .getByRole('button', {
              name:
                locale === 'es'
                  ? 'Cambiar idioma a inglés'
                  : 'Switch language to Spanish',
              exact: true,
            })
            .boundingBox();
          expect(navigation!.x + navigation!.width).toBeLessThanOrEqual(
            language!.x,
          );
        }
        await page
          .locator('#main-navigation')
          .getByRole('link', {
            name: locale === 'es' ? 'Planes' : 'Plans',
            exact: true,
          })
          .click();
        await expect(page).toHaveURL(/#planes$/);
        if (await menu.isVisible())
          await expect(menu).toHaveAttribute('aria-expanded', 'false');
      }
      await page.setViewportSize({ width: 844, height: 390 });
      await checkLayout(page, 'pricing-landscape', info);
      expect(privatePlans).toEqual([]);
      expect(checkout).toEqual([]);
      await pricing.locator('[data-plan="monthly"]').getByRole('link').click();
      await expect(page).toHaveURL(/\/login$/);
    });
  }

test('signed-in visitors reach the real Premium workspace without starting checkout', async ({
  page,
}) => {
  const fixture = await installPremiumFixtures(page, true);
  await page.route('https://www.tradingview-widget.com/**', (route) =>
    route.abort(),
  );
  await page.goto('/');
  const pricing = page.locator('#planes');
  const premiumLink = pricing
    .locator('[data-plan="annual"]')
    .getByRole('link', { name: 'Gestionar Premium', exact: true });
  await expect(premiumLink).toHaveAttribute('href', '/dashboard/premium');
  expect(
    fixture.reads.some((path) => path.includes('/subscriptions/plans')),
  ).toBe(false);
  await premiumLink.click();
  await expect(page).toHaveURL(/\/dashboard\/premium$/);
  await expect(
    page.getByRole('heading', { name: 'Mi cuenta Premium', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Quitar AAPL', exact: true }),
  ).toBeVisible();
  expect(fixture.writes).toEqual([]);
});
