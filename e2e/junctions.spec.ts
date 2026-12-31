import { expect, type Locator, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';

test('the spell filter applies to the other pages', async ({ page }) => {
  await page.goto(PATHS.en.spellList);
  const ultima = page.getByRole('rowheader', { name: 'Ultima' });
  await expect(ultima).toBeVisible();

  await page.getByRole('button', { name: /^Filter spells/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('checkbox', { name: 'Ultima' }).uncheck();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(ultima).toHaveCount(0);

  await page.getByRole('button', { name: 'Spells list' }).click();
  await page.getByRole('link', { name: 'Best junctions' }).click();
  await expect(page.getByRole('region', { name: 'HP' })).toContainText(
    'Full-life4,800',
  );
  await expect(page.getByText('Ultima')).toHaveCount(0);
});

test('the builder junctions, moves and releases a spell', async ({ page }) => {
  await page.goto(PATHS.en.builder);
  await page.getByRole('button', { name: 'HP: Empty' }).click();
  await page.getByRole('button', { name: 'Ultima, HP: 6,000' }).click();
  const hp = page.getByRole('button', { name: 'HP: Ultima 6,000' });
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
  await expect(page.getByText('Absorbs 50%')).toBeVisible();
});

test('the junctions stay after a new visit', async ({ page }) => {
  await page.goto(PATHS.en.builder);
  await page.getByRole('button', { name: 'HP: Empty' }).click();
  await page.getByRole('button', { name: 'Ultima, HP: 6,000' }).click();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'HP: Ultima 6,000' }),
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
  ['another stat', 'Status Defense 3', 'Reflect, HP: 2,000'],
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

  test('in the spells list', async ({ page }) => {
    await page.goto(PATHS.en.spellList);
    await page.getByRole('button', { name: 'HP', exact: true }).click();
    const row = page.getByRole('row', { name: /^Holy/ });
    const name = row.getByRole('rowheader');
    const [hp, strength] = [0, 1].map((n) => row.getByRole('cell').nth(n));
    await expect(name).toHaveCSS('background-color', 'rgb(75, 67, 15)');
    await row.hover();
    await expect(name).toHaveCSS('background-color', POINTED);
    await expect(strength).toHaveCSS('background-color', SELECTED);
    await page.getByRole('banner').hover();
    await expect(name).toHaveCSS('background-color', SELECTED);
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

  const strength = page.getByRole('button', { name: /^Strength: / });
  await strength.click();
  await expect(names.first()).toHaveText('Ultima');
  await strength.click();
  await expect(names.first()).toHaveText('Aero');
});

test('a click on a value keeps or completes the selected slot', async ({
  page,
}) => {
  await page.goto(PATHS.en.builder);
  const slot = (name: RegExp) => page.getByRole('button', { name });
  const value = (name: string) => page.getByRole('button', { name });

  await value('Ultima, Strength: 100').click();
  const strength = slot(/^Strength: Ultima 100/);
  await expect(strength).toHaveAttribute('aria-pressed', 'false');

  await strength.click();
  await value('Full-life, HP: 4,800').click();
  await expect(slot(/^HP: Full-life 4,800/)).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(strength).toHaveAttribute('aria-pressed', 'true');

  await value('Holy, Strength: 55').click();
  await expect(slot(/^Strength: Holy 55/)).toHaveAttribute(
    'aria-pressed',
    'false',
  );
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

  await spell('Ultima').hover();
  await expect(title).toHaveText('Ultima');
  await spell('Ultima').click();
  await spell('Holy').hover();
  await expect(title).toHaveText('Ultima');
  await expect(spell('Ultima')).toHaveAttribute('aria-pressed', 'true');

  await spell('Holy').click();
  await expect(title).toHaveText('Holy');
  await spell('Holy').click();
  await spell('Ultima').hover();
  await expect(title).toHaveText('Ultima');
});

test('a click locks a spell in the details of the spells list', async ({
  page,
}) => {
  await page.goto(PATHS.en.spellList);
  const row = (name: string) =>
    page.getByRole('row', { name: new RegExp(`^${name}`) });
  const title = page.locator('main').getByRole('heading', { level: 3 });

  await row('Ultima').click();
  await row('Holy').hover();
  await expect(title).toHaveText('Ultima');
  await expect(
    row('Ultima').getByRole('button', { name: 'Ultima' }),
  ).toHaveAttribute('aria-pressed', 'true');

  await row('Holy').click();
  await expect(title).toHaveText('Holy');
  await row('Holy').click();
  await row('Ultima').hover();
  await expect(title).toHaveText('Ultima');
});

test('the best junctions show the junctioned spells without a background', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const junctions = { hp: 'full', str: 'ultima' };
    localStorage.setItem('ff8-utils.state', JSON.stringify({ junctions }));
  });
  await page.goto(PATHS.en.best);
  const spell = (name: string) =>
    page
      .getByRole('region', { name: 'HP', exact: true })
      .getByRole('button', { name });
  await expect(spell('Full-life')).toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)',
  );
  await expect(spell('Full-life')).toHaveCSS('color', JUNCTIONED);
  await expect(spell('Ultima').getByText('Ultima', { exact: true })).toHaveCSS(
    'color',
    'rgb(196, 196, 196)',
  );
});

for (const path of [PATHS.en.spellList, PATHS.en.best])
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
    await spell.click();
    await expect(details).not.toHaveCSS('border-top-color', blue);
    await expect(title).not.toHaveCSS('color', blue);
  });

test('the table of all junctions has the look of the table of the builder, and the sources', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const junctions = { hp: 'full', str: 'meteor' };
    localStorage.setItem('ff8-utils.state', JSON.stringify({ junctions }));
  });
  const looks = async () => {
    await page.getByRole('banner').hover();
    await expect(page.locator('tbody tr').first()).toContainText('Ultima');
    return page.locator('table').evaluate((table) =>
      ['Ultima', 'Full-life', 'Meteor', 'Holy'].map((spell) => {
        const row = [...table.querySelectorAll('tbody tr')].find(
          ({ textContent }) => textContent?.startsWith(spell),
        );
        const cells = [...(row?.children ?? [])].filter(
          (cell) => !cell.querySelector('[data-icon]'),
        );
        const unit = row?.querySelector('td')?.getBoundingClientRect().width;
        return [table.querySelector('thead th'), ...cells].map(
          (cell, index, all) => {
            if (!cell) return null;
            const { color, backgroundColor, fontSize } = getComputedStyle(cell);
            const { y, width, height } = cell.getBoundingClientRect();
            // The names have a different width, and the last column can have a space for the scroll bar.
            const hasSameWidth = cell.matches('td') && index < all.length - 1;
            const box = [y, height].map(Math.round);
            return {
              look: [spell, color, backgroundColor, fontSize, ...box].join(),
              width: hasSameWidth && unit ? width / unit : null,
            };
          },
        );
      }),
    );
  };
  await page.goto(PATHS.en.builder);
  await page.getByRole('button', { name: /^HP: Full-life/ }).click();
  const builder = await looks();
  await page.goto(PATHS.en.spellList);
  await page.getByRole('button', { name: 'HP', exact: true }).click();
  // The tables have different free space, so only the proportions of the widths are the same.
  const expected = builder.map((cells) =>
    cells.map(
      (cell) =>
        cell && {
          ...cell,
          width: cell.width && expect.closeTo(cell.width, 1),
        },
    ),
  );
  expect(await looks()).toEqual(expected);
  const bars = page.locator('tbody td > :last-child:not(:first-child)');
  await expect(bars.first()).toBeHidden();
  await expect(bars.filter({ visible: true })).toHaveCount(0);
});

test('the best junctions have bars only for elements and status', async ({
  page,
}) => {
  await page.goto(PATHS.en.best);
  const lastPart = (list: string) =>
    page
      .getByRole('region', { name: list, exact: true })
      .getByRole('button')
      .first()
      .locator('> :last-child');
  await expect(lastPart('HP')).toHaveText('6,000');
  for (const list of ['Elemental Attack', 'Status Defense']) {
    await expect(lastPart(list)).toBeVisible();
    await expect(lastPart(list)).toBeEmpty();
  }
});

test('an immunity is violet, and blue in a preview', async ({ page }) => {
  await page.goto(PATHS.en.builder);
  const immune = page
    .getByRole('listitem')
    .filter({ hasText: /^Death.*Immune/ });
  const death = page.getByRole('button', { name: /^Death, Status Defense/ });
  await death.hover();
  await expect(immune).toHaveCSS('color', 'rgb(166, 227, 255)');
  await death.click();
  await page.getByRole('banner').hover();
  await expect(immune).toHaveCSS('color', 'rgb(205, 180, 255)');
});

test('a click locks an enemy in the details of the enemies list', async ({
  page,
}) => {
  await page.goto(PATHS.en.enemyList);
  const row = (name: string) =>
    page.getByRole('row', { name: new RegExp(`^${name} `) });
  const title = page.locator('main').getByRole('heading', { level: 3 });
  await row('Behemoth').hover();
  await expect(title).toHaveText('Behemoth');
  await row('Behemoth').click();
  await row('Bite Bug').hover();
  await expect(title).toHaveText('Behemoth');
  await expect(
    page.getByRole('region', { name: 'Enemy', exact: true }),
  ).toHaveCSS('border-top-color', 'rgb(166, 227, 255)');
  await row('Behemoth').click();
  await row('Bite Bug').hover();
  await expect(title).toHaveText('Bite Bug');
});

test('the 3D model of an enemy rotates, zooms and gives the focus back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1240, height: 500 });
  await page.goto(`${PATHS.en.enemyList}#tonberry`);
  const small = page.getByRole('button', { name: /^Show the 3D model/ });
  await expect(small).toHaveAttribute('data-status', 'ready');
  await small.click();
  const dialog = page.getByRole('dialog', { name: 'Tonberry' });
  await dialog.getByRole('button', { name: 'Pause the animation' }).click();
  const canvas = dialog.getByRole('img', { name: '3D model of Tonberry' });
  const expectChange = async (action: () => Promise<void>) => {
    const before = await stableImage(canvas);
    await action();
    await expect
      .poll(async () => (await canvas.screenshot()).equals(before))
      .toBe(false);
  };

  const box = await canvas.boundingBox();
  if (!box) throw new Error('The canvas is not visible.');
  await expectChange(async () => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 4, box.y + box.height / 2);
    await page.mouse.up();
  });
  await expectChange(() => page.mouse.wheel(0, -300));
  await expectChange(() =>
    dialog.getByRole('button', { name: 'Rotate left' }).click(),
  );
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(small).toBeFocused();
});

/** The camera continues to move for a short time after each action. */
async function stableImage(canvas: Locator) {
  let image = await canvas.screenshot();
  await expect(async () => {
    const next = await canvas.screenshot();
    const isStable = next.equals(image);
    image = next;
    expect(isStable).toBe(true);
  }).toPass({ intervals: [50] });
  return image;
}

for (const [source, id] of [
  ['Refine from cards', 'card'],
  ['Refine from items or spells', 'refine'],
  ['Draw points', 'point'],
  ['Draw from enemies', 'enemy'],
])
  test(`the icon of a source shows its section in the details: ${source}`, async ({
    page,
  }, { project }) => {
    test.skip(project.name === 'phone', 'The phone has no icons.');
    await page.goto(PATHS.en.spellList);
    const row = page.getByRole('row', { name: /^Fire / });
    await row.getByRole('button', { name: 'Refine from cards' }).click();
    await row.getByRole('button', { name: source }).click();
    const heading = page.locator(`h4[data-source="${id}"]`);
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect(row.getByRole('button', { name: 'Fire' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

test('the table has shadows only if it can scroll', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Only Chrome keeps the old shadows.');
  await page.goto(PATHS.en.spellList);
  const shadows = () =>
    page.locator('main [data-scroll]:has(> table)').evaluate((area) =>
      ['::before', '::after'].map((part) => {
        const { opacity, visibility } = getComputedStyle(area, part);
        return visibility === 'visible' && Number(opacity) > 0;
      }),
    );
  await expect.poll(shadows).toEqual([false, true]);
  await page
    .locator('main [data-scroll]:has(> table)')
    .evaluate((area) => area.scrollTo(0, 400));
  await expect.poll(shadows).toEqual([true, true]);

  await page.getByRole('button', { name: /^Filter spells/ }).click();
  await page
    .getByRole('region', { name: 'Spells', exact: true })
    .getByRole('button', { name: 'None' })
    .click();
  await page.getByRole('checkbox', { name: 'Aero' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect.poll(shadows).toEqual([false, false]);
});
