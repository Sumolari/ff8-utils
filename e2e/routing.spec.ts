import { expect, test } from '@playwright/test';
import { LANGUAGES, PAGES, PATHS, REDIRECTS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

for (const [from, to] of Object.entries(REDIRECTS)) {
  test(`${from} redirects to ${to}`, async ({ page }) => {
    await page.goto(from);
    await expect(page).toHaveURL(to);
    await expect(page.getByRole('main')).toBeVisible();
  });
}

for (const language of LANGUAGES) {
  for (const name of PAGES) {
    const path = PATHS[language][name];
    test(`${path} works without errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', ({ message }) => errors.push(message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page).toHaveTitle(/ – .*Final Fantasy VIII/);
      await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
      expect(await accessibilityDefects(page)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

test('the header opens each page and changes the language', async ({
  page,
}) => {
  await page.goto(PATHS.en.all);
  await page.getByRole('link', { name: 'Best junctions' }).click();
  await expect(page).toHaveURL(PATHS.en.best);
  await page.getByRole('link', { name: 'es', exact: true }).click();
  await expect(page).toHaveURL(PATHS.es.best);
  await page.getByRole('link', { name: 'Simulador de enlaces' }).click();
  await expect(page).toHaveURL(PATHS.es.builder);
});

test('the icons exist', async ({ page }) => {
  await page.goto(PATHS.en.builder);
  const icons = page.locator('link[rel="icon"], link[rel="apple-touch-icon"]');
  await expect(icons).toHaveCount(3);
  for (const icon of await icons.all()) {
    const path = await icon.getAttribute('href');
    const response = await page.request.get(path ?? '');
    expect(response.headers()['content-type']).toMatch(/^image\//);
  }
});
