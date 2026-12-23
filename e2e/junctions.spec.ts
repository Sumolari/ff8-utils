import { expect, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';

test('the spell filter applies to the other pages', async ({ page }) => {
  await page.goto(PATHS.en.all);
  const ultima = page.getByRole('rowheader', { name: 'Ultima' });
  await expect(ultima).toBeVisible();

  await page.getByRole('button', { name: 'Filter spells' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('checkbox', { name: 'Ultima' }).uncheck();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(ultima).toHaveCount(0);

  await page.getByRole('link', { name: 'Best junctions' }).click();
  await expect(page.getByRole('region', { name: 'HP' })).toContainText(
    'Full4800',
  );
  await expect(page.getByText('Ultima')).toHaveCount(0);
});

test('the builder junctions, moves and releases a spell', async ({ page }) => {
  await page.goto(PATHS.en.builder);
  await page.getByRole('button', { name: 'HP: Empty' }).click();
  await page.getByRole('button', { name: 'Ultima, HP: 6000' }).click();
  const hp = page.getByRole('button', { name: 'HP: Ultima 6000' });
  await expect(hp).toBeVisible();

  await hp.dragTo(page.getByRole('button', { name: 'Strength: Empty' }));
  await expect(page.getByRole('button', { name: 'HP: Empty' })).toBeVisible();
  const strength = page.getByRole('button', { name: 'Strength: Ultima 100' });
  await expect(strength).toHaveAttribute('aria-pressed', 'true');

  await strength.hover();
  await page.mouse.down();
  await page.mouse.move(600, 500, { steps: 3 });
  await expect(page.getByText('Drop here to release')).toBeVisible();
  await page.mouse.up();
  await expect(
    page.getByRole('button', { name: 'Strength: Empty' }),
  ).toBeVisible();
});

test('a spell name moves to a slot', async ({ page }) => {
  await page.goto(PATHS.en.builder);
  await page.getByRole('button', { name: 'HP: Empty' }).click();
  await page
    .getByRole('rowheader', { name: 'Firaga' })
    .dragTo(page.getByRole('button', { name: 'Elemental Defense 1: Empty' }));
  await expect(page.getByText('Absorb 50%')).toBeVisible();
});

test('the junctions stay after a new visit', async ({ page }) => {
  await page.goto(PATHS.en.builder);
  await page.getByRole('button', { name: 'HP: Empty' }).click();
  await page.getByRole('button', { name: 'Ultima, HP: 6000' }).click();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'HP: Ultima 6000' }),
  ).toBeVisible();
});

test('the details of a spell open the builder with that spell', async ({
  page,
}) => {
  await page.goto(PATHS.en.best);
  await page
    .getByRole('region', { name: 'Speed' })
    .getByRole('button', { name: /Triple/ })
    .hover();
  await page.getByRole('link', { name: 'Use in the builder' }).click();
  await expect(page).toHaveURL(PATHS.en.builder);
  await page.getByRole('button', { name: /^Speed/ }).click();
  await expect(
    page.getByRole('button', { name: 'Speed: Triple 70' }),
  ).toBeVisible();
});

test('"Show all" opens the list of the stat', async ({ page }) => {
  await page.goto(PATHS.en.best);
  await page.getByRole('link', { name: 'Show all: Speed' }).click();
  await expect(page.getByRole('rowheader').first()).toHaveText('Triple');
});

for (const [stat, slot, value] of [
  ['the selected stat', 'Status Defense 3', 'Reflect, Status Defense: ×9 25%'],
  [
    'the junctioned spell',
    'Status Defense 1',
    'Esuna, Status Defense: ×10 20%',
  ],
  ['another stat', 'Status Defense 3', 'Reflect, HP: 2000'],
]) {
  test(`the value under the pointer is readable: ${stat}`, async ({ page }) => {
    await page.addInitScript(() => {
      const junctions = { stDef1: 'esuna', stDef2: 'holy' };
      localStorage.setItem('ff8-utils.state', JSON.stringify({ junctions }));
    });
    await page.goto(PATHS.en.builder);
    await page.getByRole('button', { name: new RegExp(`^${slot}: `) }).click();
    const cell = page.getByRole('button', { name: value });
    await cell.hover();
    await expect(cell).toHaveCSS('background-color', 'rgb(244, 244, 244)');
    await expect(cell).toHaveCSS('color', 'rgb(20, 20, 20)');
  });
}

test('the row under the pointer is blue in all its cells', async ({ page }) => {
  await page.goto(PATHS.en.builder);
  await page.getByRole('button', { name: /^Status Defense 1: / }).click();
  await page
    .getByRole('button', { name: 'Esuna, Status Defense: ×10 20%' })
    .click();
  const cellOf = (name: string) =>
    page.getByRole('cell').filter({ has: page.getByRole('button', { name }) });
  for (const spell of ['Reflect', 'Aura', 'Esuna']) {
    await page.getByRole('button', { name: `${spell}, HP: ` }).hover();
    await expect(page.getByRole('rowheader', { name: spell })).toHaveCSS(
      'background-color',
      'rgb(31, 84, 112)',
    );
    for (const stat of ['Magic', 'Status Defense'])
      await expect(cellOf(`${spell}, ${stat}: `)).toHaveCSS(
        'background-color',
        'rgb(23, 56, 74)',
      );
  }
});

const POINTED = 'rgb(31, 84, 112)';
const SELECTED = 'rgb(23, 56, 74)';
const JUNCTIONED = 'rgb(255, 226, 90)';

test.describe('yellow is for junctioned values and blue for the selection', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const junctions = { hp: 'holy' };
      localStorage.setItem('ff8-utils.state', JSON.stringify({ junctions }));
    });
  });

  test('in all junctions', async ({ page }) => {
    await page.goto(PATHS.en.all);
    const row = page.getByRole('row', { name: /^Holy/ });
    await row.hover();
    await expect(row).toHaveCSS('background-color', POINTED);
    await page.getByRole('banner').hover();
    await expect(row).toHaveCSS('background-color', SELECTED);
    const [hp, strength] = [0, 1].map((n) => row.getByRole('cell').nth(n));
    await expect(hp).toHaveCSS('color', JUNCTIONED);
    await expect(strength).not.toHaveCSS('color', JUNCTIONED);
  });

  test('in best junctions', async ({ page }) => {
    await page.goto(PATHS.en.best);
    const holyIn = (list: string) =>
      page
        .getByRole('region', { name: list, exact: true })
        .getByRole('button', { name: /Holy/ });
    await holyIn('HP').hover();
    await expect(holyIn('HP')).toHaveCSS('background-color', POINTED);
    await expect(holyIn('HP')).toHaveCSS('color', JUNCTIONED);
    await expect(holyIn('Strength')).toHaveCSS('background-color', SELECTED);
    await expect(holyIn('Strength')).not.toHaveCSS('color', JUNCTIONED);
  });
});

test('a slot is blue under the pointer and orange when it is selected', async ({
  page,
}) => {
  await page.goto(PATHS.en.builder);
  const expectColor = async (name: string, color: string) => {
    const slot = page.getByRole('button', { name: `${name}: Empty` });
    await expect(slot).toHaveCSS('border-top-color', color);
    await expect(slot.locator('span').first()).toHaveCSS('color', color);
  };
  await page.getByRole('button', { name: 'Speed: Empty' }).hover();
  await expectColor('Speed', 'rgb(166, 227, 255)');
  await page.getByRole('button', { name: 'Speed: Empty' }).click();
  await expectColor('Speed', 'rgb(255, 160, 64)');
  await page.getByRole('button', { name: 'Luck: Empty' }).hover();
  await expectColor('Speed', 'rgb(255, 160, 64)');
  await expectColor('Luck', 'rgb(166, 227, 255)');
});

test('the column of the selected slot is orange', async ({ page }) => {
  await page.goto(PATHS.en.builder);
  await page.getByRole('button', { name: 'Speed: Empty' }).click();
  await expect(page.getByRole('columnheader', { name: 'SPD' })).toHaveCSS(
    'color',
    'rgb(255, 160, 64)',
  );
  const best = page
    .getByRole('cell')
    .filter({ has: page.getByRole('button', { name: 'Triple, Speed: 70' }) });
  await expect(best).toHaveCSS('background-color', 'rgb(140, 72, 8)');
});

test('the names of the spells in other slots are dim', async ({ page }) => {
  await page.addInitScript(() => {
    const junctions = { hp: 'ultima', str: 'meteor' };
    localStorage.setItem('ff8-utils.state', JSON.stringify({ junctions }));
  });
  await page.goto(PATHS.en.builder);
  await page.getByRole('button', { name: /^Strength: / }).click();
  const name = (spell: string) => page.getByRole('rowheader', { name: spell });
  await expect(name('Ultima')).toHaveCSS('color', 'rgb(166, 166, 166)');
  await expect(name('Meteor')).toHaveCSS('color', JUNCTIONED);
  await expect(name('Aura')).toHaveCSS('color', 'rgb(244, 244, 244)');
  await name('Ultima').hover();
  await expect(name('Ultima')).toHaveCSS('color', 'rgb(244, 244, 244)');
});

test('the table shows all the spells when no slot is selected', async ({
  page,
}) => {
  await page.goto(PATHS.en.builder);
  const names = page.getByRole('rowheader');
  await expect(names.first()).toHaveText('Aero');
  await expect(names.last()).toHaveText('Zombie');
  await expect(page.locator('th[aria-sort]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Ultima, Strength: 100' }).click();
  await expect(names.first()).toHaveText('Ultima');
  const slot = page.getByRole('button', { name: 'Strength: Ultima 100' });
  await expect(slot).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Holy, Strength: 55' }).hover();
  const preview = page.getByRole('button', { name: /^Strength: Holy 55/ });
  await expect(preview).toBeVisible();
  await preview.click();
  await expect(names.first()).toHaveText('Aero');
});

test('a click locks a spell in the details of the best junctions', async ({
  page,
}) => {
  await page.goto(PATHS.en.best);
  const spell = (name: string) =>
    page
      .getByRole('region', { name: 'HP', exact: true })
      .getByRole('button', { name });
  const title = page.locator('main').getByRole('heading', { level: 3 });
  const unlock = page.getByRole('button', { name: 'Unlock' });

  await spell('Ultima').hover();
  await expect(title).toHaveText('Ultima');
  await expect(unlock).toBeHidden();
  await spell('Ultima').click();
  await spell('Holy').hover();
  await expect(title).toHaveText('Ultima');
  await expect(spell('Ultima')).toHaveAttribute('aria-pressed', 'true');

  await spell('Holy').click();
  await expect(title).toHaveText('Holy');
  await spell('Holy').click();
  await spell('Ultima').hover();
  await expect(title).toHaveText('Ultima');

  await spell('Ultima').click();
  await unlock.click();
  await expect(unlock).toBeHidden();
  await spell('Holy').hover();
  await expect(title).toHaveText('Holy');
});

test('a click locks a spell in the details of all junctions', async ({
  page,
}) => {
  await page.goto(PATHS.en.all);
  const row = (name: string) =>
    page.getByRole('row', { name: new RegExp(`^${name}`) });
  const title = page.locator('main').getByRole('heading', { level: 3 });
  const unlock = page.getByRole('button', { name: 'Unlock' });

  await row('Ultima').click();
  await row('Holy').hover();
  await expect(title).toHaveText('Ultima');
  await expect(row('Ultima').getByRole('button')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await row('Holy').click();
  await expect(title).toHaveText('Holy');
  await row('Holy').click();
  await row('Ultima').hover();
  await expect(title).toHaveText('Ultima');

  await row('Ultima').click();
  await unlock.click();
  await row('Holy').hover();
  await expect(title).toHaveText('Holy');
});

test('the best junctions have the colors of the builder', async ({ page }) => {
  await page.addInitScript(() => {
    const junctions = { hp: 'full', str: 'ultima' };
    localStorage.setItem('ff8-utils.state', JSON.stringify({ junctions }));
  });
  await page.goto(PATHS.en.best);
  const spell = (name: string) =>
    page
      .getByRole('region', { name: 'HP', exact: true })
      .getByRole('button', { name });
  await expect(spell('Full')).toHaveCSS('background-color', 'rgb(75, 67, 15)');
  await expect(spell('Full')).toHaveCSS('color', JUNCTIONED);
  await expect(spell('Ultima').getByText('Ultima', { exact: true })).toHaveCSS(
    'color',
    'rgb(166, 166, 166)',
  );
});

for (const path of [PATHS.en.all, PATHS.en.best])
  test(`the details of a locked spell have a blue border and title in ${path}`, async ({
    page,
  }) => {
    await page.goto(path);
    const details = page.getByRole('region', { name: 'Spell', exact: true });
    const spell = page.getByRole('button', { name: 'Ultima' }).first();
    const blue = 'rgb(166, 227, 255)';
    await spell.hover();
    await expect(details).not.toHaveCSS('border-top-color', blue);
    await spell.click();
    for (const side of ['top', 'left'])
      await expect(details).toHaveCSS(`border-${side}-color`, blue);
    for (const side of ['right', 'bottom'])
      await expect(details).not.toHaveCSS(`border-${side}-color`, blue);
    const title = details.getByRole('heading', { name: 'Spell', exact: true });
    await expect(title).toHaveCSS('color', blue);
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(details).not.toHaveCSS('border-top-color', blue);
    await expect(title).not.toHaveCSS('color', blue);
  });
