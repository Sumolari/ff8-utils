import { expect, type Page, test } from '@playwright/test';
import { LANGUAGES, PAGES, PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

const JUNCTIONS = {
  hp: 'full',
  str: 'ultima',
  elemAtk: 'holy',
  elemDef1: 'shell',
  elemDef2: 'firaga',
  stAtk: 'pain',
  stDef1: 'esuna',
};

const open = async (page: Page, path: string, state: object = {}) => {
  await page.addInitScript((value) => {
    localStorage.setItem('ff8-utils.state', JSON.stringify(value));
  }, state);
  await page.goto(path);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
};

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name }).first();

const isPhone = () => test.info().project.name === 'phone';
const onlyOn = (...devices: string[]) =>
  test.skip(!devices.includes(test.info().project.name), 'Different device');

const openFilter = async (page: Page) => {
  if (isPhone()) await button(page, 'Menu').click();
  await page
    .getByRole('button', { name: /^Filter/ })
    .last()
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Filter spells' }),
  ).toBeVisible();
};

for (const language of LANGUAGES) {
  for (const name of PAGES) {
    const path = PATHS[language][name];
    test(`${path} has no defects`, async ({ page }) => {
      await open(page, path, { junctions: JUNCTIONS });
      expect(await accessibilityDefects(page)).toEqual([]);
    });
  }
}

for (const name of PAGES) {
  const path = PATHS.en[name];

  test(`${path} has a clear structure`, async ({ page }) => {
    await open(page, path);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('banner')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.locator('a[aria-current="page"]')).toHaveCount(1);
    const levels = await page
      .getByRole('heading')
      .evaluateAll((all) => all.map(({ tagName }) => Number(tagName[1])));
    for (const [index, level] of levels.entries())
      expect(level - (levels[index - 1] ?? 0)).toBeLessThanOrEqual(1);
  });

  test(`${path} fits in a width of 320 pixels`, async ({ page }) => {
    onlyOn('phone');
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, path, { junctions: JUNCTIONS });
    const width = await page.evaluate(() => document.body.scrollWidth);
    expect(width).toBeLessThanOrEqual(320);
    expect(await accessibilityDefects(page)).toEqual([]);
  });

  test(`${path} works with a zoom of 200%`, async ({ page }) => {
    onlyOn('computer');
    await page.setViewportSize({ width: 720, height: 450 });
    await open(page, path, { junctions: JUNCTIONS });
    const width = await page.evaluate(() => document.body.scrollWidth);
    expect(width).toBeLessThanOrEqual(720);
    expect(await accessibilityDefects(page)).toEqual([]);
  });
}

test.describe('the states of the pages have no defects', () => {
  const { builder, all, best } = PATHS.en;
  const state = { junctions: JUNCTIONS };

  test.afterEach(async ({ page }) => {
    if (test.info().status === 'skipped') return;
    expect(await accessibilityDefects(page)).toEqual([]);
  });

  test('empty builder', async ({ page }) => {
    await open(page, builder);
  });

  for (const slot of ['hp', 'mag', 'elemDef2', 'stAtk'])
    test(`selected slot ${slot}`, async ({ page }) => {
      await open(page, builder, state);
      await page.locator(`[data-slot="${slot}"]`).click();
    });

  for (const spell of ['holy', 'aura'])
    test(`held spell ${spell}`, async ({ page }) => {
      await open(page, `${builder}#${spell}`, state);
      await expect(button(page, 'Put back')).toBeVisible();
    });

  test('value under the mouse', async ({ page }) => {
    onlyOn('computer');
    await open(page, builder, state);
    await button(page, 'Holy, HP: 3800').hover();
    await expect(button(page, /^HP: Holy 3800/)).toBeVisible();
  });

  test('spell under the mouse', async ({ page }) => {
    onlyOn('computer');
    await open(page, builder, state);
    await page.getByRole('rowheader', { name: 'Holy' }).hover();
    await expect(button(page, /^Magic: Empty 45/)).toBeVisible();
  });

  for (const name of ['Defenses', 'Attacks'])
    test(`tab ${name}`, async ({ page }) => {
      onlyOn('phone');
      await open(page, builder, state);
      await button(page, name).click();
    });

  test('menu', async ({ page }) => {
    onlyOn('phone');
    await open(page, all, state);
    await button(page, 'Menu').click();
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  });

  test('filter', async ({ page }) => {
    await open(page, all, state);
    await openFilter(page);
  });

  for (const name of ['Elements', 'Status'])
    test(`columns of ${name}`, async ({ page }) => {
      onlyOn('tablet');
      await open(page, all, state);
      await button(page, name).click();
    });

  for (const path of [all, best])
    for (const spell of ['Ultima', 'Holy'])
      test(`details of ${spell} in ${path}`, async ({ page }) => {
        await open(page, path, state);
        await button(page, spell).click();
        await expect(
          page.getByRole('heading', { name: spell, level: 3 }),
        ).toBeVisible();
      });
});

for (const name of ['builder', 'all', 'best'] as const)
  test(`${PATHS.en[name]} has no defects without spells`, async ({ page }) => {
    await open(page, PATHS.en[name]);
    await openFilter(page);
    await button(page, 'None').click();
    await button(page, 'Close').click();
    expect(await accessibilityDefects(page)).toEqual([]);
  });

test.describe('keyboard', () => {
  test('the focus is visible on each control of the header', async ({
    page,
  }) => {
    onlyOn('computer', 'tablet');
    await open(page, PATHS.en.about);
    const count = await page
      .getByRole('banner')
      .locator('a:visible, button:visible')
      .count();
    for (let index = 0; index < count; index++) {
      await page.keyboard.press('Tab');
      const focused = page.getByRole('banner').locator(':focus');
      await expect(focused).toHaveCSS('outline-style', 'solid');
      await expect(focused).toHaveCSS('outline-color', 'rgb(255, 226, 90)');
    }
  });

  test('a junction is possible without a pointer', async ({ page }) => {
    onlyOn('computer');
    await open(page, PATHS.en.builder);
    await button(page, 'Strength: Empty').focus();
    await page.keyboard.press('Enter');
    await button(page, 'Ultima, Strength: 100').focus();
    await page.keyboard.press('Enter');
    await expect(button(page, 'Strength: Ultima 100')).toBeVisible();
    await expect(button(page, 'Ultima, Strength: 100')).toBeFocused();

    await button(page, 'Release Ultima from Strength').focus();
    await page.keyboard.press('Enter');
    await expect(button(page, 'Strength: Empty')).toBeFocused();
  });

  test('a junction is possible without a pointer in the list', async ({
    page,
  }) => {
    onlyOn('tablet', 'phone');
    await open(page, PATHS.en.builder);
    await button(page, 'Ultima').focus();
    await page.keyboard.press('Space');
    await button(page, /^Strength: /).focus();
    await page.keyboard.press('Space');
    await expect(button(page, 'Strength: Ultima 100')).toBeVisible();
  });

  test('a spell can be locked and unlocked without a pointer', async ({
    page,
  }) => {
    onlyOn('computer');
    await open(page, PATHS.en.best);
    await button(page, 'Ultima').focus();
    await page.keyboard.press('Enter');
    await expect(button(page, 'Ultima')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await button(page, 'Unlock').focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('link', { name: 'Use in the builder' }),
    ).toBeFocused();
  });

  for (const key of ['Escape', 'Close'])
    test(`the filter keeps the focus and gives it back (${key})`, async ({
      page,
    }) => {
      onlyOn('computer');
      await open(page, PATHS.en.all);
      const opener = button(page, /^Filter spells/);
      await opener.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', { name: 'Filter spells' });
      await expect(dialog.locator(':focus')).toHaveCount(1);
      await page.keyboard.press('Shift+Tab');
      const isOutside = await page.evaluate(
        () =>
          document.activeElement !== document.body &&
          !document.activeElement?.closest('dialog'),
      );
      expect(isOutside).toBe(false);
      if (key === 'Escape') await page.keyboard.press('Escape');
      else {
        await dialog.getByRole('button', { name: key }).focus();
        await page.keyboard.press('Enter');
      }
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
    });
});

test('a screen reader gets the effect of a junction', async ({ page }) => {
  onlyOn('computer');
  await open(page, PATHS.en.builder, { junctions: { hp: 'full' } });
  await button(page, 'Ultima, HP: 6000').hover();
  await expect(page.locator('[aria-live="polite"]').first()).toContainText(
    'HP 4800 → 6000',
  );
});
