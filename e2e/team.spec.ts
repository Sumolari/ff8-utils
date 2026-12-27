import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { accessibilityDefects } from './accessibility';

const PAGE = '/en/guardian-forces/team-builder';

test.beforeEach(async ({ page }) => {
  await page.goto(PAGE);
  await page.locator('astro-island[ssr]').waitFor({ state: 'detached' });
  await page
    .getByRole('button', { name: 'Suggest GFs for the main team', exact: true })
    .click();
});

test('keeps the build after a reload', async ({ page }) => {
  const squall = page.getByRole('button', { name: /^Squall/ }).first();
  await expect(squall).not.toContainText('No GFs');
  const text = await squall.textContent();
  await page.reload();
  await expect(squall).toHaveText(text ?? '');
});

test('keeps the build and the member in a new language', async ({
  page,
  isMobile,
}) => {
  const squall = page.getByRole('button', { name: /^Squall/ }).first();
  const spells = page.locator('[data-slot="str"]');
  await expect(squall).not.toContainText('No GFs');
  const build = await page.evaluate(() => JSON.stringify(localStorage));
  if (isMobile) await page.goto('/de/guardian-forces/truppe');
  else await page.getByRole('link', { name: 'de', exact: true }).click();
  await expect(page).toHaveURL('/de/guardian-forces/truppe');
  await expect(squall).toBeVisible();
  await expect(spells).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(build);
});

test('shares the build with a link', async ({ page, browser }) => {
  await page.getByRole('button', { name: 'Share' }).click();
  const link = await page.getByLabel('Link to the build').inputValue();
  const context = await browser.newContext();
  const other = await context.newPage();
  await other.goto(link);
  await other.getByRole('button', { name: 'Use this build' }).click();
  await expect(
    other.getByRole('button', { name: /^Squall/ }).first(),
  ).not.toContainText('No GFs');
  await context.close();
});

test('downloads the build and opens the file', async ({ page }) => {
  await page.getByRole('button', { name: 'Share' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download file' }).click(),
  ]);
  const buffer = await readFile(await download.path());
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Clear build' }).click();
  const squall = page.getByRole('button', { name: /^Squall/ }).first();
  await expect(squall).toContainText('No GFs');
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: 'team.json', mimeType: 'application/json', buffer });
  await page.getByRole('button', { name: 'Use this build' }).click();
  await expect(squall).not.toContainText('No GFs');
});

test('drags a GF to a member and a spell to a slot', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The touch tests select the things.');
  await page.getByRole('button', { name: 'Clear build' }).click();
  await page.getByRole('button', { name: 'Teach all abilities' }).click();
  await page
    .getByRole('button', { name: 'Ifrit, not junctioned' })
    .dragTo(page.locator('li[data-target="member-squall"]'));
  await expect(
    page.getByRole('button', { name: 'Ifrit, junctioned to Squall' }),
  ).toBeVisible();
  await page
    .locator('[data-spell="aura"] button')
    .dragTo(page.locator('[data-slot="str"]'));
  await expect(page.locator('[data-slot="str"]')).toContainText('Aura ×100');
});

test('previews a spell, and drags an ability to a slot', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The touch tests select the things.');
  await page.getByRole('button', { name: 'Teach all abilities' }).click();
  const strength = page.locator('[data-slot="str"]');
  await page.locator('[data-spell="aura"] button').hover();
  await page.mouse.down();
  await strength.hover();
  await expect(strength).toHaveAttribute('data-direction', 'up');
  await page.mouse.up();
  await expect(strength).not.toHaveAttribute('data-direction');
  await strength.click();
  await expect(strength).toContainText('Empty');

  await page.getByRole('button', { name: 'Show abilities' }).click();
  const slot = page.locator('[data-ability-slot="commands-2"]');
  await page.locator('[data-ability="20"]').dragTo(slot);
  await expect(slot).toHaveText('Magic');
  await slot.dragTo(page.locator('[data-ability-slot="commands-0"]'));
  await expect(slot).toHaveText('Empty');
});

test('shows the slots that a GF opens while the user drags it', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The touch tests select the things.');
  await page.getByRole('button', { name: 'Clear build' }).click();
  await page.getByRole('button', { name: 'Teach all abilities' }).click();
  await page
    .getByRole('button', { name: 'Ifrit, not junctioned' })
    .dragTo(page.locator('li[data-target="member-quistis"]'));
  const slot = (name: string) => page.locator(`[data-slot="${name}"]`);

  await page.getByRole('button', { name: 'Brothers, not junctioned' }).hover();
  await page.mouse.down();
  await page.locator('li[data-target="member-quistis"]').hover();
  await expect(page.getByRole('region', { name: 'Quistis' })).toBeVisible();
  await expect(slot('spr')).toHaveAttribute('data-gain', 'new');
  await expect(slot('str')).toHaveAttribute('data-gain', 'shared');
  await expect(slot('luck')).not.toHaveAttribute('data-gain');
  await page.locator('li[data-target="member-squall"]').hover();
  await expect(slot('str')).toHaveAttribute('data-gain', 'new');
  await page.mouse.up();
  await expect(page.locator('[data-gain]')).toHaveCount(0);
});

test('has no accessibility defects with a team and in its dialogs', async ({
  page,
}) => {
  const noDefects = async () =>
    expect(await accessibilityDefects(page)).toEqual([]);
  await page.locator('[data-slot="str"]').click();
  await page.locator('[data-spell="ultima"] button').click();
  await noDefects();
  await page.locator('[data-ability-slot="commands-0"]').click();
  await page.locator('[data-ability="20"]').click();
  await noDefects();
  await page.getByRole('button', { name: /^Weapon: / }).click();
  await noDefects();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Abilities of Quezacotl/ }).click();
  await page.getByRole('button', { name: 'Add abilities' }).click();
  await page.getByRole('listbox').getByRole('option').first().click();
  await noDefects();
  await page.keyboard.press('Escape');
  await page.getByLabel('I have this GF').uncheck();
  await noDefects();
  await page.keyboard.press('Escape');
  await noDefects();
  await page.getByRole('button', { name: 'Share' }).click();
  await noDefects();
});

test('dims what comes later in the story, without accessibility defects', async ({
  page,
}) => {
  await page.evaluate(() =>
    localStorage.setItem('ff8-utils.state', JSON.stringify({ story: 65 })),
  );
  await page.reload();
  await page.getByRole('button', { name: /^Weapon: / }).click();
  await expect(page.locator('[data-weapon="6"]')).toHaveAttribute('data-dim');
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Abilities of Quezacotl/ }).click();
  await page.getByRole('button', { name: 'Add abilities' }).click();
  await expect(page.locator('[role="option"][data-dim]')).not.toHaveCount(0);
  expect(await accessibilityDefects(page)).toEqual([]);
});
