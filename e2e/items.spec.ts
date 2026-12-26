import { expect, type Page, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

const { enemyList, itemList, pointList, shopList, shopMatrix, zoneList } =
  PATHS.en;
const NOW = { story: 1750 };
const HIDDEN = { story: 65, spoilers: false };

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

  for (const [name, state] of Object.entries({ all: NOW, hidden: HIDDEN }))
    test(`places of an enemy (${name})`, async ({ page }) => {
      await open(page, `${enemyList}#bite-bug`, state);
      const title = page.getByRole('heading', { name: 'Where it appears' });
      await title.scrollIntoViewIfNeeded();
      await expect(title).toBeVisible();
    });

  for (const path of [
    `${itemList}#item-7`,
    `${itemList}#item-32`,
    `${itemList}#item-120`,
    `${shopList}#shop-3`,
    `${shopList}#shop-4`,
    `${shopList}#weapon-15`,
  ])
    for (const [name, state] of Object.entries({ all: NOW, hidden: HIDDEN }))
      test(`details of ${path} (${name})`, async ({ page }) => {
        await open(page, path, state);
        await expect(page.getByRole('heading', { level: 3 })).toBeVisible();
      });

  for (const path of [itemList, shopList, shopMatrix])
    test(`${path} without spoilers`, async ({ page }) => {
      await open(page, path, { story: 0, spoilers: false });
    });

  test('matrix with a shop', async ({ page }) => {
    await open(page, shopMatrix);
    await button(page, 'Dollet').click();
    await expect(page.getByRole('heading', { level: 3 })).toBeVisible();
  });

  for (const name of [
    'Mug: all the periods',
    'You can also find other items',
    /^The chief of the Forest/,
    /magazines$/,
  ])
    test(`dialog of ${name}`, async ({ page }) => {
      await open(page, `${itemList}#item-7`);
      await button(page, name).click();
      await expect(
        page.getByRole('dialog').last().getByRole('button', { name: 'Close' }),
      ).toBeVisible();
    });
});

test('the edges of the periods have a text below the mouse', async ({
  page,
}) => {
  onlyOn('computer');
  await open(page, `${itemList}#item-7`);
  await page.locator('li > button + div [role=img]').first().hover();
  await expect(
    page
      .getByText(/^From: /)
      .filter({ visible: true })
      .first(),
  ).toBeInViewport({ ratio: 1 });
});

test('a touch on a line shows its periods', async ({ page }) => {
  onlyOn('phone', 'tablet');
  await open(page, `${itemList}#item-7`);
  const line = page.locator('li > button + div').nth(1);
  await line.scrollIntoViewIfNeeded();
  const box = await line.boundingBox();
  if (!box) throw new Error('The line is not visible');
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByRole('dialog', { name: 'Mug' })).toBeVisible();
});

test('the dialog gives the focus back', async ({ page }) => {
  await open(page, `${itemList}#item-7`);
  const opener = button(page, 'You can also find other items');
  await opener.click();
  await expect(page.getByText('This item', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
});

test('the scrolled area of the dialog reaches the edges of the window and its button', async ({
  page,
}) => {
  await open(page, `${itemList}#item-7`);
  await button(page, /magazines$/).click();
  const area = page.getByRole('dialog').last().locator('[data-scroll]').first();
  await expect(area).toBeVisible();
  const gaps = await area.evaluate((element) => {
    const inner = element.getBoundingClientRect();
    const outer = element.parentElement?.getBoundingClientRect();
    const buttons = element.nextElementSibling?.getBoundingClientRect();
    if (!outer || !buttons) return [];
    return [
      inner.top - outer.top,
      outer.right - inner.right,
      buttons.top - inner.bottom,
      inner.left - outer.left,
    ].map(Math.round);
  });
  expect(gaps).toEqual([2, 2, 12, 2]);
});

for (const path of [itemList, shopList, shopMatrix, zoneList, pointList])
  test(`the page ${path} does not scroll below its content`, async ({
    page,
  }) => {
    await open(page, path, HIDDEN);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight,
      ),
    ).toBeLessThanOrEqual(0);
  });

test('a linked item gets a new scrolled area', async ({ page }) => {
  onlyOn('phone');
  await open(page, `${itemList}#item-54`);
  const dialog = page.getByRole('dialog');
  const area = dialog.locator('[data-scroll="y"]').first();
  await expect(area).toBeVisible();
  await area.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
    element.setAttribute('data-old', '');
  });
  await dialog.locator('a[href$="#item-161"]').first().click();
  await expect(
    dialog.getByRole('heading', { name: 'Shaman Stone' }),
  ).toBeVisible();
  await expect(dialog.locator('[data-old]')).toHaveCount(0);
  expect(await area.evaluate((element) => element.scrollTop)).toBe(0);
});

test('a weapon of an item is visible in its shop', async ({ page }) => {
  await open(page, `${shopList}#weapon-15`);
  await expect(page.locator('[data-weapon="15"]')).toBeInViewport();
});

test('the names stay when the matrix scrolls to the side', async ({ page }) => {
  onlyOn('phone');
  await open(page, shopMatrix);
  const table = page.getByRole('region', { name: 'Items for sale' });
  await table.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(
    page.getByRole('link', { name: 'Potion', exact: true }),
  ).toBeInViewport({ ratio: 1 });
});
