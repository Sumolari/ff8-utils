import { expect, type Page, test } from '@playwright/test';
import { LANGUAGES, PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

const { cardList, playerList, solver, spellList } = PATHS.en;
const IRVINE = `${cardList}#card-104`;

const open = async (page: Page, path: string) => {
  await page.goto(path);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
};
const player = (page: Page) =>
  page.getByRole('dialog', { name: 'Triple Triad player' });
const zone = (page: Page) => page.getByRole('dialog', { name: 'Zone' });
const tooltip = (page: Page) => page.locator('[popover]');

test('a mention opens a dialog, and a mention inside it goes back', async ({
  page,
}) => {
  await open(page, IRVINE);
  const link = page.getByRole('link', { name: /^Flo/ });
  await link.click();
  await expect(player(page).getByRole('heading', { level: 3 })).toBeFocused();
  await expect(page).toHaveURL(IRVINE);
  expect(await accessibilityDefects(page)).toEqual([]);

  await player(page)
    .getByRole('link', { name: /Residence/ })
    .click();
  await expect(zone(page)).toBeVisible();
  await expect(player(page)).toHaveCount(0);
  await zone(page).getByRole('button', { name: 'Back to Flo' }).click();
  await expect(player(page)).toBeVisible();

  await player(page).getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the browser goes back and forward through the mentions', async ({
  page,
}) => {
  await open(page, IRVINE);
  await page.getByRole('link', { name: /^Flo/ }).click();
  await player(page)
    .getByRole('link', { name: /Residence/ })
    .click();
  await expect(zone(page)).toBeVisible();
  await page.goBack();
  await expect(player(page)).toBeVisible();
  await page.goBack();
  await expect(player(page)).toHaveCount(0);
  await expect(
    page.getByRole('heading', { level: 3, name: 'Irvine' }),
  ).toBeVisible();
  await page.goForward();
  await expect(player(page)).toBeVisible();
});

test('the buttons of the dialog go to the list and to the solver', async ({
  page,
}) => {
  await open(page, IRVINE);
  await page.getByRole('link', { name: /^Flo/ }).click();
  await player(page)
    .getByRole('link', { name: /^Open in the/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`${playerList}#player-\\d+$`));
  await page.goBack();
  await expect(player(page)).toBeVisible();
  await player(page)
    .getByRole('link', { name: /^Solve a match/ })
    .click();
  await expect(page).toHaveURL(solver);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the phone goes back to the details of the list, or closes all', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'phone', 'Only the phone has them.');
  await open(page, IRVINE);
  const card = page.getByRole('dialog', { name: 'Card', exact: true });
  await card.getByRole('link', { name: /^Flo/ }).tap();
  await player(page).getByRole('button', { name: 'Back to Irvine' }).tap();
  await expect(card).toBeVisible();
  await card.getByRole('link', { name: /^Flo/ }).tap();
  await expect(card).toBeHidden();
  await player(page).getByRole('button', { name: 'Close' }).tap();
  await expect(page.locator('dialog')).toHaveCount(0);
});

for (const language of LANGUAGES)
  test(`the dialog fits in the window (${language})`, async ({ page }) => {
    await open(page, `${PATHS[language].zoneList}#zone-17`);
    await page.locator('a[href*="#point-"]').first().dispatchEvent('click');
    const actions = page.locator('dialog [data-mention]').last();
    await expect(actions).toBeVisible();
    for (const button of await actions.locator('.button').all())
      await expect(button).toBeInViewport({ ratio: 1 });
  });

test('a tooltip appears after a delay, and goes away', async ({ page }) => {
  test.skip(test.info().project.name !== 'computer', 'It needs a mouse.');
  await open(page, IRVINE);
  const link = page.getByRole('link', { name: /^Flo/ });
  await link.hover();
  await expect(tooltip(page)).toHaveCount(0);
  await expect(tooltip(page)).toContainText('Manageable');
  await expect(tooltip(page)).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(tooltip(page)).toHaveCount(0);

  await link.click();
  await player(page)
    .getByRole('link', { name: /Residence/ })
    .hover();
  await expect(tooltip(page)).toContainText('Fishermans Horizon');
  await page.mouse.move(5, 5);
  await expect(tooltip(page)).toHaveCount(0);
});

test('a tooltip stays while the mouse is on it', async ({ page }) => {
  test.skip(test.info().project.name !== 'computer', 'It needs a mouse.');
  const moveToTooltip = async () => {
    const box = await tooltip(page).boundingBox();
    if (!box) throw new Error('The tooltip has no box.');
    await page.mouse.move(box.x + 60, box.y + box.height / 2, { steps: 8 });
    await page.waitForTimeout(900);
    await page.mouse.down();
    await page.mouse.up();
  };
  await open(page, IRVINE);
  const link = page.getByRole('link', { name: /^Flo/ });
  await link.hover();
  await expect(tooltip(page)).toBeVisible();
  await moveToTooltip();
  await expect(tooltip(page)).toContainText('Manageable');
  await page.mouse.move(5, 5);
  await expect(tooltip(page)).toHaveCount(0);

  await link.click();
  await player(page)
    .getByRole('link', { name: /Residence/ })
    .hover();
  await expect(tooltip(page)).toBeVisible();
  await moveToTooltip();
  await expect(tooltip(page)).toContainText('Fishermans Horizon');
  await expect(player(page)).toBeVisible();
});

test('a tooltip does not have the names that are spoilers', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'computer', 'It needs a mouse.');
  await page.addInitScript(() => {
    localStorage.setItem(
      'ff8-utils.state',
      JSON.stringify({ spoilers: false, story: 65 }),
    );
  });
  await open(page, `${PATHS.en.gfList}#quezacotl`);
  const link = page.locator('a[href$="#ability-1"]');
  await link.hover();
  // The first movement can also scroll the page, which hides the tooltip.
  await expect(async () => {
    await link.hover({ position: { x: 4, y: 8 } });
    await link.hover();
    await expect(tooltip(page)).toBeVisible({ timeout: 1500 });
  }).toPass();
  await expect(tooltip(page)).toContainText('Quezacotl');
  await expect(tooltip(page)).toContainText('Hidden Guardian Force');
  await expect(tooltip(page)).not.toContainText('Diablos');
  await expect(tooltip(page).locator('a, button')).toHaveCount(0);
});

test('a click with the Ctrl key opens the list in a new tab', async ({
  context,
  page,
}) => {
  test.skip(test.info().project.name !== 'computer', 'It needs a keyboard.');
  await open(page, `${spellList}#cura`);
  const opened = context.waitForEvent('page');
  await page
    .getByRole('link', { name: /^Geezard/ })
    .click({ modifiers: ['ControlOrMeta'] });
  await expect(await opened).toHaveURL(`${PATHS.en.enemyList}#geezard`);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
