import { expect, type Page, test } from '@playwright/test';
import { MESSAGES } from '../src/i18n/messages';
import { LANGUAGES, type Language, PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

const HAND = [109, 108, 105, 102, 100];

const isPhone = () => test.info().project.name === 'phone';
/** On a phone, the match has four steps: 0 to 3. */
const goTo = async (page: Page, step: number, language: Language = 'en') => {
  if (!isPhone()) return;
  const { steps } = MESSAGES[language].solverTexts.phone;
  await page
    .getByRole('navigation', { name: steps })
    .getByRole('button')
    .nth(step)
    .click();
};
const open = async (page: Page, language: Language = 'en') => {
  await page.goto(PATHS[language].solver);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
};
const fitsInWidth = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth,
  );
const addHand = async (page: Page, ids: number[]) => {
  for (const id of ids) await page.locator(`button[data-card="${id}"]`).click();
};

test('the solver gives a way to win and follows the match', async ({
  page,
}) => {
  await open(page);
  expect(await accessibilityDefects(page)).toEqual([]);
  await goTo(page, 1);
  await addHand(page, HAND);
  await goTo(page, 3);
  await expect(page.getByText(/win|of the hands/i).first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.getByRole('button', { name: 'Make this play' }),
  ).toBeEnabled({ timeout: 20_000 });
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
  await goTo(page, 1);
  await addHand(page, HAND);
  await goTo(page, 2);
  if (!isPhone())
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
  await goTo(page, 3);
  await expect(page.getByText(/reach the goal/).first()).toBeVisible({
    timeout: 20_000,
  });
  expect(await accessibilityDefects(page)).toEqual([]);
  expect(await fitsInWidth(page)).toBe(true);
  if (!isPhone()) return;
  await expect(wanted).toBeInViewport({ ratio: 1 });
  await expect(wanted).toHaveAttribute('aria-pressed', 'true');
  const other = page
    .getByRole('group', { name: 'Card to win' })
    .getByRole('button')
    .nth(4);
  await other.click();
  await expect(page.locator('[data-target="rival-3"]')).toHaveAccessibleName(
    /Card to win/,
  );
  await expect(
    page.getByRole('button', { name: 'Make this play' }),
  ).toBeEnabled({ timeout: 20_000 });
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
  expect(await fitsInWidth(page)).toBe(true);
});

for (const language of LANGUAGES)
  test(`the actions of the match fit (${language})`, async ({ page }) => {
    test.skip(isPhone());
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
  await goTo(page, 1);
  for (const id of [14, 20, 23, 30, 33])
    await page.locator(`button[data-card="${id}"]`).click();
  await goTo(page, 3);
  if (isPhone())
    await page.getByRole('button', { name: /^(Details|More options)/ }).click();
  await expect(
    page.getByText(/way in which this player thinks|this player always/i),
  ).toBeVisible({
    timeout: 20_000,
  });
});

test('the solution has shadows where it scrolls', async ({ page }) => {
  test.skip(isPhone());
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
  expect(contents).toEqual(['""', '""']);
});

test('a phone has the match in steps, with a rematch', async ({ page }) => {
  test.skip(!isPhone());
  // It has many steps, and the solver calculates in three of them.
  test.slow();
  await open(page);
  await page.getByLabel('Elemental').check();
  await page.getByRole('button', { name: 'Next: Cards' }).click();
  await addHand(page, HAND);
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.getByRole('button', { name: 'Next: Opponent' }).click();
  // The list of the previous step was long.
  await expect(page.getByText('Do you see its cards?')).toBeInViewport();
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.getByRole('button', { name: 'Start the match' }).click();
  const play = page.getByRole('button', { name: 'Make this play' });
  await expect(play).toBeEnabled({ timeout: 20_000 });
  const cell = page.locator('[data-target="4"]');
  await cell.click();
  await page.getByRole('button', { name: 'Fire' }).click();
  await expect(cell).toHaveAccessibleName(/Fire/);
  expect(await accessibilityDefects(page)).toEqual([]);
  await cell.click();
  await expect(play).toBeEnabled({ timeout: 20_000 });
  await play.click();

  await page.getByRole('button', { name: 'Card of the opponent' }).click();
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.getByRole('button', { name: 'Level 3', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: /^Level 3/ }),
  ).toBeInViewport();
  await page.locator('button[data-card="27"]').click();
  await expect(page.getByText('Select its cell on the board.')).toBeVisible();
  await page.locator('[data-target][data-free]').first().click();
  await expect(page.locator('[data-target="rival-0"]')).toBeDisabled();
  await expect(play).toBeEnabled({ timeout: 20_000 });

  await page.getByRole('button', { name: 'Rematch player' }).click();
  await expect(page.getByLabel('Elemental')).toBeChecked();
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('[data-target="rival-0"]')).toBeDisabled();
});

for (const language of LANGUAGES)
  test(`the steps of a phone fit (${language})`, async ({ page }) => {
    test.skip(!isPhone());
    // The bars of the browser can leave this height, and many phones have this width.
    await page.setViewportSize({ width: 360, height: 664 });
    await open(page, language);
    const { solverTexts } = MESSAGES[language];
    const expectFit = async () => {
      expect(await fitsInWidth(page)).toBe(true);
      const cut = await page
        .locator('main button:visible, main nav:visible')
        .evaluateAll((parts) =>
          parts
            .filter((part) => part.scrollWidth > part.clientWidth + 1)
            .map((part) => part.textContent),
        );
      expect(cut).toEqual([]);
    };
    await expectFit();
    await goTo(page, 1, language);
    await addHand(page, HAND);
    await expectFit();
    await goTo(page, 2, language);
    await expectFit();
    await goTo(page, 3, language);
    const play = page.getByRole('button', { name: solverTexts.play });
    await expect(play).toBeEnabled({ timeout: 20_000 });
    await expectFit();
    await play.click();
    await expectFit();
    await page
      .getByRole('button', { name: solverTexts.phone.rivalCard, exact: true })
      .click();
    await expectFit();
  });

test('the list of the players opens at the present one', async ({ page }) => {
  await page.goto(`${PATHS.en.solver}#player-60`);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page
    .locator('main button[aria-haspopup="dialog"]:visible')
    .first()
    .click();
  const option = page.getByRole('option', { selected: true });
  await expect(option).toHaveAttribute('data-player', '60');
  await expect(option).toBeInViewport();
});
