import { expect, test } from '@playwright/test';
import { LANGUAGES, PAGES, PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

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
      expect(await accessibilityDefects(page)).toEqual([]);
    });
  }
}
