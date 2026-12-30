import { expect, type Page, test } from '@playwright/test';
import { MESSAGES } from '../src/i18n/messages';
import { LANGUAGES, PATHS } from '../src/i18n/routes';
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

test('the user selects the card to win with the rule Direct', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'Direct', exact: true }).click();
  await addHand(page, HAND);
  await page.getByRole('button', { name: "Opponent's cards" }).click();
  await addHand(page, [0, 1, 2, 3, 4]);
  const wanted = page
    .getByRole('group', { name: 'Card to win' })
    .getByRole('button')
    .nth(2);
  await wanted.click();
  await expect(wanted).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-target="rival-1"]')).toHaveAccessibleName(
    /Card to win/,
  );
  await expect(page.getByText(/^Goal: win /)).toBeVisible();
  await expect(page.getByRole('heading', { name: /goal/ })).toBeVisible({
    timeout: 20_000,
  });
  expect(await accessibilityDefects(page)).toEqual([]);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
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

for (const language of LANGUAGES)
  test(`the actions of the match fit (${language})`, async ({ page }) => {
    await page.goto(`${PATHS[language].solver}#player-1`);
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
    const { solverTexts } = MESSAGES[language];
    const button = page.getByRole('button', {
      name: solverTexts.emptyRivalHand,
    });
    await button.scrollIntoViewIfNeeded();
    const area = button.locator('..');
    const actions = await area.boundingBox();
    const slot = await page.locator('[data-target="rival-4"]').boundingBox();
    expect((slot?.y ?? 0) + (slot?.height ?? 0)).toBeLessThanOrEqual(
      actions?.y ?? 0,
    );
    expect(
      await area.evaluate((box) => box.scrollWidth - box.clientWidth),
    ).toBe(0);
  });

test('the user searches a player in the list', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /Any player/ }).click();
  const field = page.getByRole('combobox');
  await expect(field).toBeFocused();
  expect(await accessibilityDefects(page)).toEqual([]);
  await field.fill('xxxx');
  await page.getByRole('button', { name: 'Clear the search' }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('');
  await field.fill('timber');
  expect(await accessibilityDefects(page)).toEqual([]);
  const option = page.getByRole('option').first();
  await expect(option).toContainText('Timber');
  await option.click();
  await expect(field).toBeHidden();
  await expect(
    page.getByRole('button', { name: /^Opponent .*Timber/ }),
  ).toBeVisible();
  expect(await accessibilityDefects(page)).toEqual([]);
});

test('the solution uses the way of playing of the selected player', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: /Any player/ }).click();
  await page.getByRole('option').nth(6).click();
  for (const id of [14, 20, 23, 30, 33])
    await page.locator(`button[data-card="${id}"]`).click();
  await expect(
    page.getByText(/way in which this player thinks|this player always/i),
  ).toBeVisible({
    timeout: 20_000,
  });
});

test('the solution has shadows only where it scrolls', async ({ page }, {
  project,
}) => {
  await open(page);
  await addHand(page, HAND);
  const play = page.getByRole('button', { name: 'Make this play' }).first();
  await expect(play).toBeVisible({ timeout: 20_000 });
  const contents = await play.evaluate((button) => {
    const area = button.closest('[data-scroll="y"]') as Element;
    return ['::before', '::after'].map(
      (part) => getComputedStyle(area, part).content,
    );
  });
  // On a phone the page scrolls, and not the solution.
  const content = project.name === 'phone' ? 'none' : '""';
  expect(contents).toEqual([content, content]);
});
