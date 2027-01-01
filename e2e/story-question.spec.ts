import { expect, type Page, test } from '@playwright/test';
import { accessibilityDefects } from './accessibility';

test.use({ storageState: { cookies: [], origins: [] } });

const question = (page: Page) =>
  page.getByRole('dialog', { name: 'Do you want to see all the story?' });
const selector = (page: Page) =>
  page.getByRole('dialog', { name: 'Story point' });

/** The search opens only when the code of the dialogs is ready and no question covers the page. */
const expectNoQuestion = async (page: Page) => {
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.keyboard.press('/');
  await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
};

test('only an answer closes the question of the first visit', async ({
  page,
}) => {
  await page.goto('/en/enemies/list');
  await expect(question(page)).toBeVisible();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  await page.mouse.click(5, 5);
  await expect(question(page)).toBeVisible();
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.getByRole('button', { name: /^Show all the story/ }).click();
  await expect(question(page)).toBeHidden();
  await page.reload();
  await expectNoQuestion(page);
});

test('a new player selects and confirms a story point', async ({ page }, {
  project,
}) => {
  await page.goto('/en/enemies/list');
  await page.getByRole('button', { name: /no spoilers$/ }).click();
  await expect(selector(page)).toBeVisible();
  expect(await accessibilityDefects(page)).toEqual([]);
  if (project.name === 'phone') {
    await selector(page)
      .getByRole('button', { name: /Change$/ })
      .click();
    const picker = selector(page).first();
    await picker.getByRole('button', { name: /^Hidden event 1\./ }).click();
    await picker.getByRole('listitem').nth(1).getByRole('button').click();
  } else
    await selector(page)
      .getByRole('button', { name: 'Next story point' })
      .click();
  await expect(selector(page)).toHaveCount(1);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  await expect(selector(page)).toBeVisible();

  // Without the confirmation, the site asks again.
  await page.reload();
  await expect(question(page)).toBeVisible();
  await page.getByRole('button', { name: /no spoilers$/ }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expectNoQuestion(page);
});

test('the question waits for a page with spoilers', async ({ page }) => {
  await page.goto('/en/spells/list');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  // The browser loads the code of the dialogs after the page.
  await page.waitForTimeout(1000);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/en/triple-triad/cards');
  await expect(question(page)).toBeVisible();
});

test('the details of a spell wait for the answer', async ({ page }) => {
  await page.goto('/en/spells/list');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const details = page.getByRole('heading', { name: 'Curaga' });
  await page
    .getByRole('button', { name: /^Curaga/ })
    .first()
    .click();
  await expect(question(page)).toBeVisible();
  await expect(details).toHaveCount(0);
  await page.getByRole('button', { name: /^Show all the story/ }).click();
  await expect(question(page)).toBeHidden();
  await expect(details).toBeVisible();
});
