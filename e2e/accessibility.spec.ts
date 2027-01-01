import { expect, type Page, test } from '@playwright/test';
import magic from '../src/data/magic.json' with { type: 'json' };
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

const openSettings = async (page: Page) => {
  if (isPhone()) await button(page, 'Menu').click();
  await page.getByRole('button', { name: 'Settings' }).last().click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
};

const openSpellFilter = async (page: Page) => {
  await button(page, /^Filter spells/).click();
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
    await expect(page.locator('[aria-current="page"]')).toHaveCount(1);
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
  const { builder, spellList, best, enemyList } = PATHS.en;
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
    await button(page, 'Holy, HP: 3,800').hover();
    await expect(button(page, /^HP: Holy 3,800/)).toBeVisible();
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
    await open(page, spellList, state);
    await button(page, 'Menu').click();
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  });

  test('breadcrumb with a nested list', async ({ page }) => {
    await open(page, spellList, state);
    await button(page, 'Spells').first().click();
    await button(page, 'Enemies').click();
    await expect(
      page.getByRole('link', { name: 'Enemies list' }),
    ).toBeInViewport({ ratio: 1 });
  });

  for (const path of [spellList, builder, best])
    test(`spells that the player cannot get in ${path}`, async ({ page }) => {
      await open(page, path, { ...state, story: 0 });
    });

  test('breadcrumb', async ({ page }) => {
    await open(page, spellList, state);
    await button(page, 'Spells list').click();
    await expect(
      page.getByRole('link', { name: 'Best junctions' }),
    ).toBeVisible();
  });

  for (const query of ['', 'ultim', 'zzz'])
    test(`search of "${query}"`, async ({ page }) => {
      await open(page, spellList, state);
      await button(page, 'Search').click();
      await page.getByRole('combobox').fill(query);
    });

  for (const enemy of [
    'ifrit',
    'bite-bug',
    'omega-weapon',
    'ultimecia-last-form-lower-part',
  ])
    test(`details of ${enemy}`, async ({ page }) => {
      await open(page, `${enemyList}#${enemy}`);
      await expect(page.getByRole('heading', { level: 3 })).toBeVisible();
    });

  test('spells and items out of the level range', async ({ page }) => {
    await open(page, `${enemyList}#caterchipillar`, {
      story: 1750,
      levels: { squall: 10 },
      fighters: ['squall'],
    });
    const spell = page.getByRole('link', { name: 'Thundaga' });
    await spell.scrollIntoViewIfNeeded();
    await expect(page.getByTitle('Out of your level range')).toHaveCount(7);
  });

  test('note about the level of an enemy', async ({ page }) => {
    await open(page, `${enemyList}#grat`, {
      levels: { squall: 25 },
      fighters: ['squall'],
    });
    const level = page.getByRole('button', { name: /^Lv / }).last();
    if (test.info().project.name === 'computer') await level.hover();
    else await level.tap();
    const note = page
      .getByRole('tooltip')
      .filter({ hasText: 'This enemy appears', visible: true });
    await expect(note).toHaveCount(1);
    await expect(note).toBeInViewport({ ratio: 1 });
  });

  test('note about a battle in a script', async ({ page }) => {
    await open(page, `${enemyList}#granaldo`);
    const battle = page.getByRole('button', { name: '62', exact: true });
    await battle.first().scrollIntoViewIfNeeded();
    if (test.info().project.name === 'computer') await battle.first().hover();
    else await battle.first().tap();
    const note = page
      .getByRole('tooltip')
      .filter({ hasText: 'Battle 62', visible: true });
    await expect(note).toHaveCount(1);
    await expect(note).toBeInViewport({ ratio: 1 });
  });

  test('3D model', async ({ page }) => {
    await open(page, `${enemyList}#bomb`);
    await button(page, /^Show the 3D model/).click();
    await expect(button(page, 'Zoom in')).toBeEnabled();
  });

  test('settings', async ({ page }) => {
    await open(page, spellList, state);
    await openSettings(page);
  });

  test('filter of the spells', async ({ page }) => {
    await open(page, spellList, state);
    await openSpellFilter(page);
  });

  for (const power of ['line', 'best'])
    test(`tables of spells with the power view "${power}"`, async ({
      page,
    }) => {
      onlyOn('computer', 'tablet');
      await open(page, spellList, { power });
      await expect(
        page.getByRole('group', { name: 'Power of the spells' }),
      ).toBeVisible();
    });

  test('bar of the story', async ({ page }) => {
    onlyOn('computer', 'tablet');
    await open(page, enemyList, { spoilers: false });
    await openSettings(page);
    const bar = page.getByRole('slider', { name: 'Story point' });
    const box = await bar.boundingBox();
    if (!box) throw new Error('The bar is not visible');
    await bar.click({ position: { x: box.width / 2, y: box.height / 2 } });
    await expect(bar).toHaveValue('22');
    await expect(button(page, 'Show the name')).toBeVisible();
  });

  test('parties of a story point', async ({ page }) => {
    await open(page, enemyList, { spoilers: false, story: 92 });
    await openSettings(page);
    await page.getByRole('radio').nth(2).check();
    await expect(
      page.getByRole('spinbutton', { name: 'Level of Selphie' }),
    ).toBeVisible();
    const portraits = page.getByRole('dialog').locator('img');
    await expect
      .poll(() =>
        portraits.evaluateAll((all) =>
          all.every((image) => (image as HTMLImageElement).naturalWidth === 32),
        ),
      )
      .toBe(true);
  });

  test('note about Apocalypse', async ({ page }) => {
    await open(page, spellList);
    await openSpellFilter(page);
    const spell = page.locator('label', { hasText: 'Apocalypse' });
    if (test.info().project.name === 'computer') await spell.hover();
    else await spell.tap();
    const note = page.getByRole('tooltip').filter({ hasText: 'Apocalypse' });
    await expect(note).toBeVisible();
    await expect(note).toBeInViewport({ ratio: 1 });
  });

  test('filter of enemies without results', async ({ page }) => {
    await open(page, enemyList, { story: 0 });
    await button(page, /^Optional bosses/).click();
    await expect(page.getByText(/^There are no enemies/)).toBeVisible();
  });

  test('types of encounter and dim enemies in the table', async ({ page }) => {
    await open(page, enemyList, { spoilers: false, story: 648 });
    const table = page.getByRole('table');
    await expect(
      table.getByRole('button', { name: 'NORG Pod' }),
    ).toHaveAccessibleDescription(/^You cannot find/);
    const icon = table.getByRole('button', { name: 'Boss' }).first();
    await icon.scrollIntoViewIfNeeded();
    if (test.info().project.name === 'computer') await icon.hover();
    else await icon.tap();
    const note = page
      .getByRole('tooltip')
      .filter({ hasText: 'Boss:', visible: true });
    await expect(note).toHaveCount(1);
    await expect(note).toBeInViewport({ ratio: 1 });
    if (test.info().project.name !== 'computer')
      await expect(page.locator('tr[data-selected]')).toHaveCount(0);
  });

  for (const title of ['Story points', 'Script'])
    test(`note about "${title}" of an enemy`, async ({ page }) => {
      await open(page, `${enemyList}#ifrit`);
      const icon = button(page, `More information: ${title}`);
      await icon.scrollIntoViewIfNeeded();
      if (test.info().project.name === 'computer') await icon.hover();
      else await icon.tap();
      const note = page.getByRole('tooltip').filter({ visible: true });
      await expect(note).toHaveCount(1);
      await expect(note).toBeInViewport({ ratio: 1 });
    });

  test('hidden enemies of a spell', async ({ page }) => {
    await open(page, `${spellList}#curaga`, { spoilers: false, story: 92 });
    const hidden = page.getByRole('button', { name: /^Hidden enemy/ }).first();
    await hidden.focus();
    await page.keyboard.press('Shift');
    await expect(
      page.getByText('Spoiler: press here').filter({ visible: true }),
    ).toHaveCount(1);
  });

  test('hidden story points of an enemy', async ({ page }) => {
    await open(page, `${enemyList}#elite-soldier`, {
      spoilers: false,
      story: 1750,
    });
    await expect(button(page, /^Hidden event/).first()).toBeVisible();
  });

  test('note about the spoilers', async ({ page }) => {
    await open(page, spellList);
    await openSettings(page);
    const info = button(page, 'More information: Show spoilers');
    const note = page
      .getByRole('tooltip')
      .filter({ hasText: 'Without spoilers' });
    await expect(note).toBeHidden();
    if (test.info().project.name === 'computer') await info.hover();
    else await info.tap();
    await expect(note).toBeVisible();
    await expect(note).toBeInViewport({ ratio: 1 });
  });

  for (const [path, spell, type] of [
    [spellList, 'Cura', 'Temporary enemy'],
    [spellList, 'Ultima', 'Optional boss'],
    [best, 'Ultima', 'Optional boss'],
  ])
    test(`${type} in the details of ${spell} in ${path}`, async ({ page }) => {
      await open(page, path);
      await button(page, new RegExp(`\\b${spell}\\b`)).click();
      const icon = button(page, type);
      if (test.info().project.name === 'computer') await icon.hover();
      else await icon.tap();
      const note = page
        .getByRole('tooltip')
        .filter({ hasText: `${type}:`, visible: true });
      await expect(note).toHaveCount(1);
      await expect(note).toBeInViewport({ ratio: 1 });
      const [from, to] = [await icon.boundingBox(), await note.boundingBox()];
      if (!from || !to) throw new Error('The icon or its text has no box');
      const below = to.y - from.y - from.height;
      const above = from.y - to.y - to.height;
      expect(Math.max(below, above)).toBeGreaterThanOrEqual(0);
      expect(Math.max(below, above)).toBeLessThan(12);
    });

  test('story points', async ({ page }) => {
    onlyOn('phone');
    await open(page, enemyList, { spoilers: false, story: 0 });
    await openSettings(page);
    await button(page, /Change$/).click();
    await button(page, 'Other discs').click();
    await button(page, 'Disc 2').click();
    await button(page, /^Hidden event 1\./).click();
    await expect(
      page
        .getByRole('dialog', { name: 'Story point' })
        .getByRole('button', { name: /^After/ }),
    ).toBeVisible();
  });

  for (const path of [spellList, best])
    test(`enemies out of the range of the party in ${path}`, async ({
      page,
    }) => {
      const party = { levels: { squall: 10 }, fighters: ['squall'] };
      await open(page, path, { ...state, ...party, story: 1750 });
      await button(page, 'Meteor').click();
      await expect(
        page.getByText('Out of your level range').filter({ visible: true }),
      ).toBeVisible();
    });

  for (const name of ['Elements', 'Status'])
    test(`columns of ${name}`, async ({ page }) => {
      onlyOn('tablet');
      await open(page, spellList, state);
      await button(page, name).click();
    });

  for (const path of [spellList, best])
    for (const spell of ['Ultima', 'Holy'])
      test(`details of ${spell} in ${path}`, async ({ page }) => {
        await open(page, path, state);
        await button(page, spell).click();
        await expect(
          page.getByRole('heading', { name: spell, level: 3 }),
        ).toBeVisible();
      });
});

for (const name of ['builder', 'spellList', 'best'] as const)
  test(`${PATHS.en[name]} has no defects without spells`, async ({ page }) => {
    await open(page, PATHS.en[name], { hidden: Object.keys(magic) });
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
    await page.keyboard.press('Enter');
    await expect(button(page, 'Ultima')).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  for (const key of ['Escape', 'Close'])
    test(`the settings keep the focus and give it back (${key})`, async ({
      page,
    }) => {
      onlyOn('computer');
      await open(page, PATHS.en.spellList);
      const opener = button(page, 'Settings');
      await opener.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', { name: 'Settings' });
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

  test('moves along the bar of the story', async ({ page }) => {
    onlyOn('computer');
    await open(page, PATHS.en.enemyList);
    await openSettings(page);
    const bar = page.getByRole('slider', { name: 'Story point' });
    await bar.focus();
    await page.keyboard.press('Home');
    await expect(bar).toHaveAttribute('aria-valuetext', 'Start of disc 1');
    await page.keyboard.press('ArrowRight');
    await expect(bar).toHaveValue('1');
    await page.keyboard.press('Home');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('rowheader')).toHaveCount(6);
  });

  test('selects a point of the story', async ({ page }) => {
    onlyOn('phone');
    await open(page, PATHS.en.enemyList);
    await openSettings(page);
    const story = button(page, /Change$/);
    await story.focus();
    await page.keyboard.press('Enter');
    const picker = page.getByRole('dialog', { name: 'Story point' });
    await picker.getByRole('button', { name: 'Disc 1' }).focus();
    await page.keyboard.press('Enter');
    await expect(
      picker.getByRole('button', { name: 'Start of disc 1' }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(picker).toBeHidden();
    await expect(story).toBeFocused();
    await expect(story).toContainText('Start of disc 1');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('rowheader')).toHaveCount(6);
  });
});

test('a screen reader gets the effect of a junction', async ({ page }) => {
  onlyOn('computer');
  await open(page, PATHS.en.builder, { junctions: { hp: 'full' } });
  await button(page, 'Ultima, HP: 6,000').hover();
  await expect(page.locator('[aria-live="polite"]').first()).toContainText(
    'HP 4,800 → 6,000',
  );
});
