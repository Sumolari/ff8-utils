import { expect, type Locator, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

test('the chocobo forests show their solutions, and the card goes to them', async ({
  page,
}) => {
  await page.goto(PATHS.en.chocobo);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  expect(await accessibilityDefects(page)).toEqual([]);
  const overflow = await page
    .getByRole('main')
    .evaluate((main) => main.scrollWidth - main.clientWidth);
  expect(overflow).toBe(0);
  await page.goto(`${PATHS.en.cardList}#card-81`);
  await page.getByRole('link', { name: 'Show the chocobo quest' }).click();
  await expect(page).toHaveURL(new RegExp(PATHS.en.chocobo));
});

test('the maps of the forests move, and the page still scrolls over them', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'There is no wheel');
  await page.goto(PATHS.en.chocobo);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const map = page.getByRole('group', {
    name: 'The ways of the chocobos to the Sanctuary',
  });
  await map.scrollIntoViewIfNeeded();
  const step = map.locator('[data-route]').first();
  await expect(step).toBeVisible();
  const widthOfMap = () =>
    map.locator('[data-route]').evaluateAll((all) => {
      const lefts = all.map((one) => one.getBoundingClientRect().left);
      return Math.max(...lefts) - Math.min(...lefts);
    });
  const topOfMap = async () => (await map.boundingBox())?.y ?? 0;
  const first = { width: await widthOfMap(), top: await topOfMap() };

  await map.hover();
  await page.mouse.wheel(0, -100);
  await expect.poll(topOfMap).toBeGreaterThan(first.top);
  expect(await widthOfMap()).toBeCloseTo(first.width, 0);

  await map.hover();
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -300);
  await page.keyboard.up('Control');
  await expect.poll(widthOfMap).toBeGreaterThan(first.width * 1.1);

  const before = await step.boundingBox();
  await map.hover();
  await page.mouse.down();
  await page.mouse.move(700, 300, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(async () => (await step.boundingBox())?.x)
    .not.toBeCloseTo(before?.x ?? 0, 0);
});

test('the buttons of the map do not cover the ways to the Sanctuary', async ({
  page,
}) => {
  await page.goto(PATHS.en.chocobo);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const map = page.getByRole('group', {
    name: 'The ways of the chocobos to the Sanctuary',
  });
  await map.scrollIntoViewIfNeeded();
  const boxesOf = (items: Locator) =>
    items.evaluateAll((all) =>
      all.map((one) => {
        const { left, right, top, bottom } = one.getBoundingClientRect();
        return { left, right, top, bottom };
      }),
    );
  const buttons = await boxesOf(map.locator('xpath=..').getByRole('button'));
  const marks = await boxesOf(map.locator('[data-route], [class*="letter"]'));
  expect(buttons.length).toBeGreaterThan(0);
  expect(marks.length).toBeGreaterThan(100);
  for (const button of buttons)
    for (const mark of marks)
      expect(
        mark.right < button.left ||
          mark.left > button.right ||
          mark.bottom < button.top ||
          mark.top > button.bottom,
      ).toBe(true);
});

test('only the first map loads before the user goes to it', async ({
  page,
}) => {
  await page.goto(PATHS.en.chocobo);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await expect(page.locator('[data-mini-map]')).toHaveCount(6);
  const eager = page.locator('img:not([loading="lazy"])');
  await expect(page.getByRole('main').locator(eager)).toHaveCount(1);
  await expect(
    page.getByRole('group', { name: 'Map of the world' }).locator(eager),
  ).toHaveCount(1);
});

test('each map opens in a large dialog', async ({ page }) => {
  await page.goto(PATHS.en.chocobo);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const name = 'The Roaming Forest on the map of the world';
  const small = page.getByRole('group', { name });
  await small.scrollIntoViewIfNeeded();
  const before = await small.boundingBox();
  const button = page.getByRole('button', { name: 'Enlarge the map' }).nth(3);
  await button.click();
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog.getByText('C', { exact: true })).toBeVisible();
  const large = await dialog.getByRole('group', { name }).boundingBox();
  expect(large?.height).toBeGreaterThan((before?.height ?? 0) * 1.3);
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
});

test('the name of a forest goes to its solution, and the browser goes back', async ({
  page,
}) => {
  await page.goto(PATHS.en.chocobo);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const heading = page.getByRole('heading', { name: 'Roaming Forest' });
  const link = page.getByRole('link', { name: 'C Roaming Forest' });
  await link.click();
  await expect(page).toHaveURL(/#forest-roaming$/);
  await expect(heading).toBeInViewport();
  await expect
    .poll(async () => (await heading.boundingBox())?.y)
    .toBeLessThan(300);
  await page.goBack();
  await expect(link).toBeInViewport();
  await page.goForward();
  await expect(heading).toBeInViewport();

  await page.goto(`${PATHS.en.chocobo}#forest-fun`);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Forest of Fun' }),
  ).toBeInViewport();
});
