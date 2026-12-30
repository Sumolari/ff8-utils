import { expect, type Page, test } from '@playwright/test';
import { LANGUAGES, PATHS } from '../src/i18n/routes';
import { PLAYER_MODELS, PLAYERS } from '../src/logic/card-players';
import { accessibilityDefects } from './accessibility';

const { cardList, playerList } = PATHS.en;
const NOW = { story: 1750 };
const HIDDEN = { story: 65, spoilers: false };
const [SIREN, MINIMOG_OF_THE_QUEEN, PUPU] = [85, 100, 47];
const owner = PLAYERS.find(({ card }) => card === SIREN)?.number;

const open = async (page: Page, path: string, state: object = NOW) => {
  await page.addInitScript((value) => {
    localStorage.setItem('ff8-utils.state', JSON.stringify(value));
  }, state);
  await page.goto(path);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
};
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name }).first();
const onlyOn = (...devices: string[]) =>
  test.skip(!devices.includes(test.info().project.name), 'Different device');

test.describe('the states have no defects', () => {
  test.afterEach(async ({ page }) => {
    if (test.info().status === 'skipped') return;
    expect(await accessibilityDefects(page)).toEqual([]);
  });

  for (const [name, state] of Object.entries({ all: NOW, hidden: HIDDEN })) {
    for (const cards of ['table', 'album'])
      test(`${cards} of the cards (${name})`, async ({ page }) => {
        await open(page, cardList, { ...state, cards });
      });

    for (const path of [
      `${cardList}#card-0`,
      `${cardList}#card-${MINIMOG_OF_THE_QUEEN}`,
      `${cardList}#card-${PUPU}`,
      `${playerList}#player-${owner}`,
    ])
      test(`details of ${path} (${name})`, async ({ page }) => {
        await open(page, path, { ...state, cards: 'table' });
        await expect(page.getByRole('heading', { level: 3 })).toBeVisible();
      });

    test(`cards of a player (${name})`, async ({ page }) => {
      await open(page, `${playerList}#player-${owner}`, state);
      await button(page, /^Show the \d+ cards$/).click();
      await expect(
        page.getByRole('dialog', { name: /^Cards of/ }),
      ).toBeVisible();
    });
  }
});

test('a card in the dialog of a player opens the card', async ({ page }) => {
  await open(page, `${playerList}#player-${owner}`);
  await button(page, /^Show the \d+ cards$/).click();
  await page.getByRole('link', { name: 'Siren', exact: true }).click();
  const card = page.getByRole('dialog', { name: 'Card', exact: true });
  await expect(card.getByRole('heading', { name: 'Siren' })).toBeVisible();
  await card.getByRole('button', { name: 'Close' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: /^Cards of/ })).toBeVisible();
});

for (const language of LANGUAGES)
  test(`the player panel opens the solver (${language})`, async ({ page }) => {
    const { playerList: list, solver } = PATHS[language];
    await open(page, `${list}#player-${owner}`);
    const link = page.locator(`a[href="${solver}#player-${owner}"]`);
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeInViewport({ ratio: 1 });
    const overflow = await link.evaluate(({ parentElement: area }) =>
      area ? area.scrollWidth - area.clientWidth : undefined,
    );
    expect(overflow).toBe(0);
    await link.click();
    await expect(page).toHaveURL(solver);
    // On a phone, the match starts with its rules.
    await expect(
      page.locator('[data-target="player-0"], input[type="checkbox"]').first(),
    ).toBeVisible();
  });

for (const path of [playerList, PATHS.es.playerList])
  test(`${path} fits in the window`, async ({ page }) => {
    onlyOn('computer');
    await open(page, path);
    const table = page.getByRole('table');
    for (const width of [1440, 1280, 1240, 1180, 1024, 820, 700]) {
      await page.setViewportSize({ width, height: 900 });
      const hidden = await table.evaluate(({ parentElement: area }) =>
        area ? area.scrollWidth - area.clientWidth : undefined,
      );
      expect(hidden, `width of ${width}`).toBe(0);
    }
  });

test('the browser gets only the 3D models of the players on the screen', async ({
  page,
}) => {
  await open(page, playerList);
  const links = page.locator('link[rel="prefetch"][href*="/models/"]');
  await expect(links).not.toHaveCount(0);
  expect(await links.count()).toBeLessThan(PLAYER_MODELS.length / 2);
  // The Queen of Cards at the escape pod is far below the first rows.
  const [{ model, number }] = PLAYERS;
  const link = page.locator(`link[href*="/${model}."]`);
  await expect(link).toHaveCount(0);
  await page.locator(`tr[data-name="${number}"]`).scrollIntoViewIfNeeded();
  await expect(link).toHaveCount(1);
});

test('the picture of a player opens the 3D model', async ({ page }) => {
  await open(page, playerList);
  const picture = button(page, /^Show the 3D model of/);
  await picture.click();
  const dialog = page.getByRole('dialog', { name: /Balamb Garden|Library/ });
  await expect(dialog.locator('[data-status="ready"]')).toBeVisible();
  await expect(page.locator('tr [aria-pressed="true"]')).toHaveCount(0);
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

for (const path of [
  `${playerList}#player-3`,
  '/en/triple-triad/cards#card-94',
  '/en/world/zones#zone-48',
])
  test(`the details of ${path} have a picture that opens the 3D model`, async ({
    page,
  }) => {
    await open(page, path);
    const picture = page
      .getByRole('button', { name: /^Show the 3D model of/ })
      .and(page.locator(':not(table button)'))
      .first();
    await picture.scrollIntoViewIfNeeded();
    const box = await picture.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(40);
    expect(box?.height).toBeGreaterThanOrEqual(40);
    await picture.click();
    await expect(
      page.getByRole('dialog').last().locator('[data-status="ready"]'),
    ).toBeVisible();
  });

test('the levels in the list open the cards, and keep the selection', async ({
  page,
}) => {
  onlyOn('computer', 'tablet');
  await open(page, playerList);
  await button(page, /^Levels: /).click();
  await expect(page.getByRole('dialog', { name: /^Cards of/ })).toBeVisible();
  await expect(page.locator('tr [aria-pressed="true"]')).toHaveCount(0);
});

test('the phone starts with the album', async ({ page }) => {
  onlyOn('phone');
  await open(page, cardList);
  await expect(button(page, 'Album')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Geezard').click();
  await expect(page.getByRole('dialog', { name: 'Card' })).toBeVisible();
});
