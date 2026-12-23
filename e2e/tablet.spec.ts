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

test('the totals fit in a small tablet', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.addInitScript(() => {
    const junctions = { elemDef1: 'firaga', elemDef2: 'fira', stDef1: 'pain' };
    localStorage.setItem('ff8-utils.state', JSON.stringify({ junctions }));
  });
  await page.goto(PATHS.es.builder);
  await expect(page.getByText('Absorbe 130%')).toBeVisible();
  const cutNames = await page
    .locator('main li > span:first-child')
    .evaluateAll((names) =>
      names
        .filter(({ scrollWidth, clientWidth }) => scrollWidth > clientWidth)
        .map(({ textContent }) => textContent),
    );
  expect(cutNames).toEqual([]);
});

test('the groups of stats change the columns', async ({ page }) => {
  await page.goto(PATHS.en.all);
  const speed = page.getByRole('columnheader', { name: 'SPD' });
  await expect(speed).toBeVisible();
  await page.getByRole('button', { name: 'Elements' }).tap();
  await expect(speed).toBeHidden();
  await expect(
    page.getByRole('columnheader', { name: 'Elem A' }),
  ).toHaveAttribute('aria-sort', 'descending');
});

for (const name of ['all', 'best'] as const) {
  test(`a second touch closes the details in ${PATHS.en[name]}`, async ({
    page,
  }) => {
    await page.goto(PATHS.en[name]);
    const spell = page.getByRole('button', { name: 'Ultima' }).first();
    const unlock = page.getByRole('button', { name: 'Unlock' });
    await spell.tap();
    await expect(unlock).toBeVisible();
    await spell.tap();
    await expect(unlock).toBeHidden();
    await expect(page.getByText('No spell selected')).toBeVisible();
  });
}

test('the buttons of a locked spell fit in the details', async ({ page }) => {
  await page.goto(PATHS.es.best);
  await page.getByRole('button', { name: 'Artema' }).first().tap();
  const right = async (name: string, role: 'button' | 'region') => {
    const box = await page.getByRole(role, { name, exact: true }).boundingBox();
    return box ? box.x + box.width : Number.NaN;
  };
  expect(await right('Desbloquear', 'button')).toBeLessThanOrEqual(
    (await right('Magia', 'region')) - 16,
  );
});
