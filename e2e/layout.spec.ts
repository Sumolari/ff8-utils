import { expect, test } from '@playwright/test';
import { LANGUAGES, PAGES, PATHS } from '../src/i18n/routes';

for (const language of LANGUAGES) {
  for (const name of PAGES) {
    const path = PATHS[language][name];
    test(`${path} fits in the width of the screen`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
      const extraWidth = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      expect(extraWidth).toBeLessThanOrEqual(0);
    });
  }
}

test('the table of the spells fits in its window', async ({ page }) => {
  await page.goto('/es/magias/lista');
  for (const width of [1920, 1540, 1539, 1440, 1239, 1000, 820, 700]) {
    await page.setViewportSize({ width, height: 900 });
    const extra = await page
      .getByRole('table')
      .evaluate(({ parentElement: area }) =>
        area ? area.scrollWidth - area.clientWidth : undefined,
      );
    expect(extra, String(width)).toBe(0);
  }
});
