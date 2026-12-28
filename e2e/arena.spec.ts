import { expect, type Page, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';
import { touch } from './touch';

const card = (id: number, owner: string) => ({ card: { id, owner } });
const [GAYLA, FUNGUAR, BLOOD_SOUL, GRENDEL, BOMB] = [5, 1, 8, 19, 36];
const arena = {
  rules: ['same', 'plus', 'sameWall', 'elemental'],
  board: [
    {},
    card(GAYLA, 'player'),
    {},
    { element: 'fire' },
    {},
    card(GAYLA, 'rival'),
    {},
    card(FUNGUAR, 'rival'),
    card(BLOOD_SOUL, 'rival'),
  ],
};

const open = async (page: Page) => {
  await page.addInitScript(
    (value) => {
      localStorage.setItem('ff8-utils.state', JSON.stringify(value));
    },
    { arena },
  );
  await page.goto(PATHS.en.arena);
  // The page restores the saved match a moment after its start.
  await expect(cell(page, 1)).toHaveAttribute('data-owner');
};
const cell = (page: Page, index: number) =>
  page.locator(`button[data-target="${index}"]`);
const centerOf = async (page: Page, selector: string) => {
  const element = page.locator(selector);
  await element.scrollIntoViewIfNeeded();
  const box = await element.boundingBox();
  if (!box) throw new Error(`${selector} is not visible`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const onlyOn = (...devices: string[]) =>
  test.skip(!devices.includes(test.info().project.name), 'Different device');

test('a drag shows the result before the drop', async ({ page }) => {
  onlyOn('computer');
  await open(page);
  const from = await centerOf(page, `[data-card="${GRENDEL}"]`);
  const to = await centerOf(page, 'button[data-target="4"]');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await expect(cell(page, 5)).toHaveAttribute('data-captured', 'same');
  await expect(cell(page, 7)).toHaveAttribute('data-captured', 'same');
  await expect(cell(page, 8)).toHaveAttribute('data-captured', 'combo');
  await expect(cell(page, 5)).toHaveAttribute('data-owner', 'player');
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.mouse.move(5, 5, { steps: 3 });
  await expect(cell(page, 5)).toHaveAttribute('data-owner', 'rival');
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
  await expect(cell(page, 4)).toHaveAttribute('data-owner', 'player');
  await expect(cell(page, 8)).toHaveAttribute('data-owner', 'player');
});

test('a play moves the cards as in the game, and then the board is clean', async ({
  page,
}) => {
  onlyOn('computer');
  await open(page);
  const table = page.locator('[data-moving]');
  await page.locator(`[data-card="${GRENDEL}"]`).click();
  await cell(page, 4).hover();
  await expect(page.getByText('Preview', { exact: true })).toBeVisible();
  await expect(table).toHaveCount(0);
  await cell(page, 4).click();
  await expect(page.getByText('Preview', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Same!')).toBeVisible();
  await expect(page.getByText('Combo!')).toBeVisible();
  await expect(page.getByText('Combo!')).toBeHidden();
  expect(
    await table.evaluate((element) =>
      element
        .getAnimations({ subtree: true })
        .every(({ playState }) => playState === 'finished'),
    ),
  ).toBe(true);
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.locator(`[data-card="${BOMB}"]`).click();
  await expect(table).toHaveCount(0);
});

test('without motion, a play shows only its result', async ({ page }) => {
  onlyOn('computer');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.locator(`[data-card="${GRENDEL}"]`).click();
  await cell(page, 4).click();
  await expect(cell(page, 8)).toHaveAttribute('data-owner', 'player');
  await expect(page.getByText('Same!')).toBeHidden();
});

test('a preview does not move the element of a cell', async ({ page }) => {
  onlyOn('computer');
  await open(page);
  const element = cell(page, 3).locator('[data-effect]');
  const place = await element.boundingBox();
  await page.locator(`[data-card="${GRENDEL}"]`).click();
  await cell(page, 4).hover();
  await expect(cell(page, 5)).toHaveAttribute('data-captured', 'same');
  expect(await element.boundingBox()).toEqual(place);
});

test('a card that goes back to the list leaves the board', async ({ page }) => {
  onlyOn('computer');
  await open(page);
  const from = await centerOf(page, 'button[data-target="1"]');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 20, from.y + 20, { steps: 3 });
  const out = await centerOf(page, '[data-target="out"]');
  await page.mouse.move(out.x, out.y, { steps: 5 });
  await page.mouse.up();
  await expect(cell(page, 1)).not.toHaveAttribute('data-owner');
});

test('the board keeps its size when the user selects a cell', async ({
  page,
}) => {
  await open(page);
  const before = await cell(page, 0).boundingBox();
  await cell(page, 3).click();
  await expect(
    page.getByRole('button', { name: 'Fire', exact: true }),
  ).toBeVisible();
  expect(await cell(page, 0).boundingBox()).toEqual(before);
  expect(await accessibilityDefects(page)).toEqual([]);
});

test('a finger selects a card and then a cell', async ({ page }) => {
  onlyOn('phone', 'tablet');
  await open(page);
  await page.locator(`[data-card="${BOMB}"]`).tap();
  await cell(page, 3).tap();
  await expect(cell(page, 3)).toHaveAttribute('data-owner', 'player');
  await expect(cell(page, 3)).toContainText('+1');
});

test('a finger drags a card to the board', async ({ page }) => {
  onlyOn('phone', 'tablet');
  await open(page);
  const finger = await touch(page, page.locator(`[data-card="${FUNGUAR}"]`));
  await expect(page.locator('[data-ghost]')).toBeVisible();
  await finger.moveTo(cell(page, 6));
  await expect(cell(page, 6)).toHaveAttribute('data-new', 'true');
  await finger.end();
  await expect(cell(page, 6)).toHaveAttribute('data-owner', 'player');
});

test('the dialog of the rules changes the active rules', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Rules', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Rules' });
  await dialog.getByRole('checkbox', { name: 'Same', exact: true }).uncheck();
  await expect(dialog.getByText(/^Same Wall has an effect only/)).toBeVisible();
  expect(await accessibilityDefects(page)).toEqual([]);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('Plus · Same Wall · Elemental')).toBeVisible();
});

test('only the page scrolls vertically, and a finger takes a card up', async ({
  page,
}) => {
  onlyOn('phone', 'tablet');
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  expect(
    await page
      .locator('main [data-scroll]')
      .evaluateAll((all) =>
        all.every((area) => area.scrollHeight <= area.clientHeight),
      ),
  ).toBe(true);
  const card = page.locator(`[data-card="${FUNGUAR}"]`);
  const finger = await touch(page, card);
  await finger.moveTo(page.locator('main [data-scroll] h2').first());
  await expect(page.locator('[data-ghost]')).toBeVisible({ timeout: 250 });
  await finger.moveTo(cell(page, 6));
  await finger.end();
  await expect(cell(page, 6)).toHaveAttribute('data-owner', 'player');
});

test('the shadow of the scrolled cards starts at the top of the list', async ({
  page,
}) => {
  onlyOn('computer');
  const topOfShadow = () =>
    page
      .locator('main [data-scroll="y"]:has(section h2 + ul)')
      .evaluate((area) => getComputedStyle(area, '::before').top);
  await open(page);
  expect(await topOfShadow()).toBe('0px');
  await page.goto(PATHS.en.cardList);
  await page.getByRole('button', { name: 'Album', exact: true }).click();
  expect(await topOfShadow()).toBe('0px');
});

test('nothing is wider than the page', async ({ page }) => {
  await open(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
