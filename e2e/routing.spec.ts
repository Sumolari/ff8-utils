import { expect, test } from '@playwright/test';

for (const [path, expected] of [
  ['/junctions', '/en/junctions/all'],
  ['/enlaces', '/es/enlaces/todos'],
  ['/en', '/en/junctions/all'],
  ['/es', '/es/enlaces/todos'],
  ['/en/junctions', '/en/junctions/all'],
  ['/es/enlaces', '/es/enlaces/todos'],
  ['/es/junctions/best', '/es/enlaces/mejores'],
]) {
  test(`${path} redirects to ${expected}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(expected);
    await expect(page.getByRole('heading', { level: 2 })).toBeVisible();
  });
}

for (const [locale, expected] of [
  ['en-US', '/en/junctions/all'],
  ['es-ES', '/es/enlaces/todos'],
  ['fr-FR', '/es/enlaces/todos'],
]) {
  test.describe(`with the browser language ${locale}`, () => {
    test.use({ locale });

    test(`/ redirects to ${expected}`, async ({ page }) => {
      await page.goto('/');
      await expect(page).toHaveURL(expected);
    });
  });
}

for (const [path, language, title] of [
  ['/en/junctions/all', 'en', 'Final Fantasy VIII Utils'],
  ['/es/enlaces/todos', 'es', 'Utilidades para Final Fantasy VIII'],
]) {
  test(`${path} has a translated title`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
  });

  test(`${path} declares its language`, async ({ page }) => {
    test.fail(true, 'Known defect: the layout reads a missing route parameter');
    await page.goto(path);
    expect(await page.locator('html').getAttribute('lang')).toBe(language);
  });
}
