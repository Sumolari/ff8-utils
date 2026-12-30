import { expect, type Page, test } from '@playwright/test';
import { MESSAGES } from '../src/i18n/messages';
import { LANGUAGES, type Language, PATHS } from '../src/i18n/routes';
import {
  cellAt,
  handAt,
  paintedScreen,
  photographed,
} from '../src/test/painted-match';
import { pngImage } from '../tools/datamine/images.mts';
import { accessibilityDefects } from './accessibility';

const [WIDTH, HEIGHT] = [1280, 800];
const pictureOf = (cards: Parameters<typeof paintedScreen>[0]) => {
  const { width, data } = photographed(
    paintedScreen(cards),
    [
      [100, 0],
      [1180, 0],
      [1180, 800],
      [100, 800],
    ],
    WIDTH,
    HEIGHT,
  );
  return {
    name: 'match.png',
    mimeType: 'image/png',
    buffer: pngImage(width, Buffer.from(data)),
  };
};
/** The cards of a hand go from the top to the bottom. */
const handOf = (owner: 'player' | 'rival', ids: number[]) =>
  ids.map((id, index) => ({
    id,
    owner,
    at: handAt(owner, ids.length - 1 - index),
  }));
const MATCH = pictureOf([
  { id: 59, owner: 'player', at: cellAt(0), mark: 1 },
  { id: 63, owner: 'rival', at: cellAt(4) },
  { id: 18, owner: 'rival', at: cellAt(6) },
  ...handOf('player', [39, 99, 5]),
  ...handOf('rival', [80, 43, 7, 20]),
]);

const openDialog = async (page: Page, language: Language = 'en') => {
  const { importTexts } = MESSAGES[language];
  await page.goto(`${PATHS[language].solver}#player-1`);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.getByRole('button', { name: importTexts.button }).click();
  return page.getByRole('dialog', { name: importTexts.title });
};
const select = (page: Page, file: typeof MATCH) =>
  page.locator('dialog input[type="file"]').last().setInputFiles(file);

test('a picture replaces the match of the solver', async ({ page }) => {
  const dialog = await openDialog(page);
  expect(await accessibilityDefects(page)).toEqual([]);
  await select(page, MATCH);
  const corner = dialog.locator('[data-place="cell-0"]');
  await expect(corner).toHaveAttribute('data-owner', 'player', {
    timeout: 20_000,
  });
  expect(await accessibilityDefects(page)).toEqual([]);

  const wrong = dialog.locator('[data-place="player-4"]');
  const picker = page.getByRole('dialog', { name: 'Your cards' });
  const choose = async (option: string, query = '') => {
    await wrong.click();
    await picker.getByRole('combobox').fill(query);
    await picker.getByRole('option', { name: option }).click();
    await expect(picker).toHaveCount(0);
    await expect(wrong).toBeFocused();
  };
  await wrong.click();
  await expect(picker.getByRole('option', { selected: true })).toBeInViewport();
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(picker).toHaveCount(0);
  await choose('No card');
  const submit = dialog.getByRole('button', { name: 'Import', exact: true });
  await expect(submit).toBeDisabled();
  await choose(MESSAGES.en.cards[6], MESSAGES.en.cards[6].toUpperCase());

  await corner.click();
  const cell = page.getByRole('dialog', { name: 'Cell 1', exact: true });
  await expect(cell.getByRole('option', { selected: true })).toBeInViewport();
  await cell.getByRole('button', { name: 'Opponent' }).click();
  expect(await accessibilityDefects(page)).toEqual([]);
  await expect(corner).toHaveAttribute('data-owner', 'rival');
  await cell.getByRole('button', { name: 'You', exact: true }).click();
  await cell.getByRole('button', { name: 'Close' }).click();
  await expect(corner).toHaveAttribute('data-owner', 'player');

  // A cell without a card, and a cell with one.
  const empty = dialog.locator('[data-place="cell-1"]');
  await empty.click();
  const other = page.getByRole('dialog', { name: 'Cell 2', exact: true });
  await other.getByRole('button', { name: 'Fire' }).click();
  expect(await accessibilityDefects(page)).toEqual([]);
  await other.getByRole('button', { name: 'Close' }).click();
  await expect(empty).toHaveAccessibleName(/No card.*Fire/);
  const center = dialog.locator('[data-place="cell-4"]');
  await center.click();
  const middle = page.getByRole('dialog', { name: 'Cell 5', exact: true });
  await middle.getByRole('button', { name: 'Ice' }).click();
  await middle.getByRole('button', { name: 'Close' }).click();
  await expect(center).toHaveAccessibleName(/Ice/);
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.screenshot({ path: test.info().outputPath('review.png') });
  await submit.click();

  await expect(dialog).toBeHidden();
  for (const [cell, element] of [
    [1, /Fire/],
    [4, /Ice/],
  ] as const)
    await expect(page.locator(`[data-target="${cell}"]`)).toHaveAccessibleName(
      element,
    );
  const { cards } = MESSAGES.en;
  for (const [slot, id] of [
    ['player-0', 59],
    ['player-1', 63],
    ['player-4', 6],
    ['rival-0', 18],
    ['rival-4', 20],
  ] as const)
    await expect(page.locator(`[data-target="${slot}"]`)).toHaveAccessibleName(
      new RegExp(cards[id]),
    );
});

test('a bar shows the progress of the reading', async ({ page }) => {
  await page.addInitScript(() => {
    const values: number[] = [];
    Object.assign(window, { values });
    new MutationObserver(() => {
      const bar =
        document.querySelector<HTMLProgressElement>('dialog progress');
      if (bar && bar.position >= 0) values.push(bar.position);
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  const dialog = await openDialog(page);
  await select(page, MATCH);
  await expect(dialog.locator('[data-place]')).toHaveCount(19, {
    timeout: 20_000,
  });
  await expect(dialog.getByRole('progressbar')).toHaveCount(0);
  const values = await page.evaluate(
    () => (window as unknown as { values: number[] }).values,
  );
  expect(new Set(values).size).toBeGreaterThan(5);
});

test('the user can show where the board is', async ({ page }) => {
  const dialog = await openDialog(page);
  await select(page, pictureOf([]));
  const corner = dialog.getByRole('button', { name: 'Top left corner' });
  await expect(corner).toBeVisible({ timeout: 20_000 });
  expect(await accessibilityDefects(page)).toEqual([]);
  const before = await corner.boundingBox();
  await corner.press('ArrowRight');
  await expect
    .poll(async () => (await corner.boundingBox())?.x)
    .toBeGreaterThan(before?.x ?? 0);
  if (!before) throw new Error('no corner');
  await corner.hover();
  await page.mouse.down();
  await page.mouse.move(before.x + 60, before.y + 50);
  await page.mouse.up();
  await expect
    .poll(async () => (await corner.boundingBox())?.y)
    .toBeGreaterThan(before.y + 10);
});

test('a file that is not a picture gives a message', async ({ page }) => {
  const dialog = await openDialog(page);
  await select(page, { ...MATCH, buffer: Buffer.from('text') });
  await expect(dialog.getByText('cannot be opened')).toBeVisible();
});

for (const language of LANGUAGES)
  test(`the review fits (${language})`, async ({ page }) => {
    const dialog = await openDialog(page, language);
    await select(page, MATCH);
    await expect(dialog.locator('[data-place]')).toHaveCount(19, {
      timeout: 20_000,
    });
    const wide = () =>
      dialog.evaluate((element) =>
        [
          element,
          ...element.querySelectorAll(
            'button, p, h3, [data-scroll], [role="option"]',
          ),
        ]
          .filter((part) => part.scrollWidth > part.clientWidth + 1)
          .map((part) => part.textContent),
      );
    expect(await wide()).toEqual([]);
    await dialog.locator('[data-place="cell-0"]').click();
    await expect(page.getByRole('option').first()).toBeAttached();
    expect(await wide()).toEqual([]);
  });
