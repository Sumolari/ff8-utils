import { expect, type Page, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

const HAND = [109, 108, 105, 102, 100];

const open = async (page: Page) => {
  await page.goto(PATHS.en.solver);
  await expect(page.getByText('Add your five cards')).toBeVisible();
};
const addHand = async (page: Page, ids: number[]) => {
  for (const id of ids) await page.locator(`button[data-card="${id}"]`).click();
};

test('the solver gives a way to win and follows the match', async ({
  page,
}) => {
  await open(page);
  expect(await accessibilityDefects(page)).toEqual([]);
  await addHand(page, HAND);
  await expect(page.getByRole('heading', { name: /win/i }).first()).toBeVisible(
    { timeout: 20_000 },
  );
  await expect(
    page.getByRole('button', { name: 'Make this play' }),
  ).toBeVisible({ timeout: 20_000 });
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.getByRole('button', { name: 'Make this play' }).click();
  await expect(page.locator('[data-target][data-owner="player"]')).toHaveCount(
    6,
  );
  await expect(page.getByText('Turn of the opponent')).toBeVisible({
    timeout: 20_000,
  });
});

test('a drag puts a card in the hand of the rival', async ({ page }, {
  project,
}) => {
  test.skip(project.name !== 'computer');
  await open(page);
  await page
    .locator('button[data-card="5"]')
    .dragTo(page.locator('[data-target="rival-2"]'));
  await expect(page.locator('[data-target="rival-2"]')).toHaveAccessibleName(
    /^Card 3\. Gayla/,
  );
});

test('nothing is wider than the page', async ({ page }) => {
  await open(page);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});
