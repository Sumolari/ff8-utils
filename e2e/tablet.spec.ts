import { expect, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';
import { touch } from './touch';

test('a finger moves a spell to a slot and out of it', async ({ page }) => {
  await page.goto(PATHS.en.builder);
  await page.getByRole('button', { name: 'HP: Empty' }).tap();
  const magic = page.getByRole('button', { name: /^Magic: / });

  const spell = await touch(
    page,
    page.getByRole('button', { name: /^Ultima/ }),
  );
  await expect(magic).toHaveAccessibleName(/\+100/);
  await spell.moveTo(magic);
  await spell.end();
  await expect(magic).toHaveAccessibleName('Magic: Ultima 100');

  const slot = await touch(page, magic);
  const releaseArea = page.getByText('Drop here to release');
  await expect(releaseArea).toBeVisible();
  await slot.moveTo(releaseArea);
  await slot.end();
  await expect(magic).toHaveAccessibleName('Magic: Empty');
});

for (const list of ['spellList', 'enemyList'] as const)
  test(`the table of ${list} has no bars`, async ({ page }) => {
    await page.goto(PATHS.en[list]);
    const bars = page.locator('tbody td > :last-child:not(:first-child)');
    await expect(bars.first()).toBeHidden();
    await expect(bars.filter({ visible: true })).toHaveCount(0);
  });

for (const [width, height] of [
  [1000, 700],
  [1024, 768],
  [744, 1133],
])
  test(`the totals fit in ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      const junctions = {
        elemDef1: 'firaga',
        elemDef2: 'fira',
        stDef1: 'pain',
      };
      localStorage.setItem('ff8-utils.state', JSON.stringify({ junctions }));
    });
    await page.goto(PATHS.es.builder);
    await expect(page.getByText('Absorbe 130%')).toBeVisible();
    const cutTexts = await page.locator('main li').evaluateAll((totals) =>
      totals
        .filter((total) => {
          const name = total.firstElementChild;
          const window = total.closest('section');
          if (!name || !window) return true;
          return (
            name.scrollWidth > name.clientWidth ||
            total.getBoundingClientRect().right >
              window.getBoundingClientRect().right - 6
          );
        })
        .map(({ textContent }) => textContent),
    );
    expect(cutTexts).toEqual([]);
  });

test('the groups of stats change the columns', async ({ page }) => {
  await page.goto(PATHS.en.spellList);
  await page.locator('astro-island[ssr]').waitFor({ state: 'detached' });
  const speed = page.getByRole('columnheader', { name: 'SPD' });
  await expect(speed).toBeVisible();
  await page.getByRole('button', { name: 'Elements' }).tap();
  await expect(speed).toBeHidden();
  await expect(
    page.getByRole('columnheader', { name: 'Elem A' }),
  ).toBeVisible();
});

for (const name of ['spellList', 'best'] as const) {
  test(`a second touch closes the details in ${PATHS.en[name]}`, async ({
    page,
  }) => {
    await page.goto(PATHS.en[name]);
    const spell = page.getByRole('button', { name: 'Ultima' }).first();
    const link = page.getByRole('link', { name: 'Use in the builder' });
    await spell.tap();
    await expect(link).toBeVisible();
    await spell.tap();
    await expect(link).toBeHidden();
    await expect(page.getByText('No spell selected')).toBeVisible();
  });
}

test('the link of a locked spell fits in the details', async ({ page }) => {
  await page.goto(PATHS.es.best);
  await page.getByRole('button', { name: 'Artema' }).first().tap();
  const right = async (name: string, role: 'link' | 'region') => {
    const box = await page.getByRole(role, { name, exact: true }).boundingBox();
    return box ? box.x + box.width : Number.NaN;
  };
  expect(await right('Usar en el simulador', 'link')).toBeLessThanOrEqual(
    (await right('Magia', 'region')) - 16,
  );
});
