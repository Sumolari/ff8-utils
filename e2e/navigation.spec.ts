import { expect, type Page, test } from '@playwright/test';

const selectMenuItem = async (page: Page, menu: string, item: string) => {
  await page.getByRole('button', { name: menu, exact: true }).click();
  await page.getByRole('menuitem', { name: item }).click();
  await expect(page.getByRole('menu')).toBeHidden();
};

test('the junctions menu opens each page', async ({ page }) => {
  await page.goto('/en/junctions/all');

  await selectMenuItem(page, 'Junctions', 'Best junctions');
  await expect(page).toHaveURL('/en/junctions/best');
  await expect(
    page.getByRole('heading', { name: 'Best junction' }),
  ).toBeVisible();

  await selectMenuItem(page, 'Junctions', 'Junctions builder');
  await expect(page).toHaveURL('/en/junctions/builder');
  await expect(
    page.getByRole('heading', { name: 'Junctions builder' }),
  ).toBeVisible();

  await selectMenuItem(page, 'Junctions', 'All junctions');
  await expect(page).toHaveURL('/en/junctions/all');
});

test('the language menu translates the current page', async ({ page }) => {
  await page.goto('/en/junctions/best');

  await selectMenuItem(page, 'Language', 'Español');
  await expect(page).toHaveURL('/es/enlaces/mejores');
  await expect(
    page.getByRole('heading', { name: 'Mejor enlace' }),
  ).toBeVisible();

  await selectMenuItem(page, 'Idioma', 'English');
  await expect(page).toHaveURL('/en/junctions/best');
});
