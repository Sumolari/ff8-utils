import { expect, type Page, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';
import { touch } from './touch';

const open = async (page: Page) => {
  await page.goto(PATHS.en.gameRules);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
};
const example = (page: Page, index: number) =>
  page.getByRole('group', { name: 'Interactive example' }).nth(index);
const COMBO = 9;

test('a card dragged to the marked cell makes the play of the example', async ({
  page,
}) => {
  await open(page);
  const combo = example(page, COMBO);
  const card = combo.locator('[data-card]');
  const goal = combo.locator('[data-target="0"]');
  const cells = combo.locator('[data-target]');
  await combo.scrollIntoViewIfNeeded();
  for (let time = 0; time < 2; time++) {
    const before = await combo.boundingBox();
    if (test.info().project.name === 'computer') {
      await card.hover();
      await page.mouse.down();
      await goal.hover();
      await expect(combo.getByText('Preview')).toBeVisible();
      await page.mouse.up();
    } else {
      const finger = await touch(page, card);
      await finger.moveTo(goal);
      await expect(combo.getByText('Preview')).toBeVisible();
      await finger.end();
    }
    await expect(cells.and(page.locator('[data-owner="player"]'))).toHaveCount(
      5,
    );
    await expect(combo.locator('[data-moving]')).toHaveCount(1);
    await expect(combo.getByText(/^Same captures the two cards/)).toBeVisible();
    expect(await combo.boundingBox()).toEqual(before);
    await combo.getByRole('button', { name: 'Restart' }).click();
    await expect(goal).not.toHaveAttribute('data-owner');
  }
  expect(await accessibilityDefects(page)).toEqual([]);
});

test('a card does not go to the board of a different example', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'computer', 'Different device');
  await page.setViewportSize({ width: 1440, height: 1600 });
  await open(page);
  await example(page, 1).locator('[data-card]').hover();
  await page.mouse.down();
  await example(page, 0).locator('[data-target="4"]').hover();
  await page.mouse.up();
  for (const index of [0, 1])
    await expect(
      example(page, index).locator('[data-target="4"]'),
    ).not.toHaveAttribute('data-owner');
});

test('the sandbox shows the numbers of a play', async ({ page }) => {
  await open(page);
  const sandbox = page.getByRole('region', { name: 'Sandbox' });
  await sandbox.locator('[data-card="9"]').click();
  await sandbox.locator('[data-target="4"]').click();
  await expect(sandbox.getByText('4 = 4')).toBeVisible();
  await expect(sandbox.locator('[data-target="1"]')).toHaveAttribute(
    'data-owner',
    'player',
  );
  await expect(sandbox.getByText('Same!')).toBeVisible();
  await expect(sandbox.getByText('Same!')).toBeHidden();
  expect(await accessibilityDefects(page)).toEqual([]);
  await sandbox.getByRole('button', { name: 'Change the cards' }).click();
  await expect(sandbox.locator('[data-card]')).toHaveCount(8);
  await sandbox.getByRole('button', { name: 'Restart' }).click();
  await expect(sandbox.locator('[data-target="4"]')).not.toHaveAttribute(
    'data-owner',
  );
});
