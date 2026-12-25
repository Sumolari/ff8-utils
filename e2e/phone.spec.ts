import { expect, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';
import { touch } from './touch';

test('a long press keeps the spell for the next slot', async ({ page }) => {
  await page.goto(PATHS.es.builder);
  await page.getByRole('button', { name: 'Vitalidad: Vacío' }).tap();
  const spell = await touch(
    page,
    page.getByRole('button', { name: /^Artema/ }),
  );
  const strength = page.getByRole('button', { name: /^Fuerza: / });
  await expect(strength).toHaveAccessibleName(/\+100/);
  await spell.end();
  await expect(page.getByRole('button', { name: 'Devolver' })).toBeVisible();

  await strength.tap();
  await expect(strength).toHaveAccessibleName('Fuerza: Artema 100');
  await page.getByRole('button', { name: 'Desenlazar Artema' }).tap();
  await expect(strength).toHaveAccessibleName('Fuerza: Vacío');
});

test('a drag shows the totals of the slot and the drop completes', async ({
  page,
}) => {
  await page.goto(PATHS.es.builder);
  await page.getByRole('button', { name: 'Ataque Elemental: Vacío' }).tap();
  const spell = await touch(
    page,
    page.getByRole('button', { name: /^Piro\+\+/ }),
  );
  await expect(page.getByText('Elige un atributo')).toBeVisible();
  const defense = page.getByRole('button', { name: /^Defensa Elemental 1: / });
  await spell.moveTo(defense);
  const absorption = page
    .getByRole('region', { name: 'Magias' })
    .getByText('Absorbe 50%');
  await expect(absorption).toBeVisible();
  await spell.end();
  await expect(defense).toHaveAccessibleName(
    'Defensa Elemental 1: Piro++ 150%',
  );
  await expect(absorption).toBeHidden();
});

test('the breadcrumb opens a page and the list opens the details', async ({
  page,
}) => {
  await page.goto(PATHS.es.builder);
  await page.getByRole('button', { name: 'Simulador de enlaces' }).tap();
  await page.getByRole('link', { name: 'Lista de magias' }).tap();
  await expect(page).toHaveURL(PATHS.es.spellList);
  await page.getByRole('button', { name: 'Tornado' }).tap();
  const dialog = page.getByRole('dialog', { name: 'Magia' });
  await expect(dialog).toContainText('Sin enlazar');
  await page.touchscreen.tap(200, 20);
  await expect(dialog).toBeHidden();
});

test('a spell can go to a slot when no slot is selected', async ({ page }) => {
  await page.goto(PATHS.es.builder);
  await page.getByRole('button', { name: 'Artema' }).tap();
  const strength = page.getByRole('button', { name: /^Fuerza: / });
  await expect(strength).toHaveAccessibleName(/\+100/);
  await strength.tap();
  await expect(strength).toHaveAccessibleName('Fuerza: Artema 100');
  await expect(strength).toHaveAttribute('aria-pressed', 'true');
});

test('the list of a stat can be sorted by name', async ({ page }) => {
  await page.goto(PATHS.en.spellList);
  const first = page.locator('tbody tr').first();
  const strength = page.getByRole('button', { name: 'STR', exact: true });
  await expect(first).toHaveText(/^Aero.*300$/s, { useInnerText: true });
  await strength.tap();
  await expect(first).toHaveText(/^Ultima.*100$/s, { useInnerText: true });
  await strength.tap();
  await expect(first).toHaveText(/^Aero.*17$/s, { useInnerText: true });
});

test('two fingers zoom the 3D model above the details of an enemy', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${PATHS.es.enemyList}#bomb`);
  await page.getByRole('button', { name: /^Mostrar el modelo 3D/ }).tap();
  const dialog = page.getByRole('dialog', { name: 'Bom' });
  await expect(dialog.getByRole('button', { name: 'Ampliar' })).toBeEnabled();
  const canvas = dialog.getByRole('img');
  const before = await canvas.screenshot();
  const client = await page.context().newCDPSession(page);
  const fingers = (type: 'touchStart' | 'touchMove', gap: number) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [
        { x: 195, y: 300 - gap, id: 0 },
        { x: 195, y: 300 + gap, id: 1 },
      ],
    });
  await fingers('touchStart', 40);
  for (const gap of [60, 80, 100]) await fingers('touchMove', gap);
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect
    .poll(async () => (await canvas.screenshot()).equals(before))
    .toBe(false);
  await dialog.getByRole('button', { name: 'Cerrar' }).tap();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('dialog', { name: 'Enemigo' })).toBeVisible();
});

test('the resistances and the levels of an enemy are not cut', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'ff8-utils.state',
      '{"story":4000,"levels":{"squall":100},"fighters":["squall"]}',
    ),
  );
  await page.goto(`${PATHS.es.enemyList}#imp`);
  const dialog = page.getByRole('dialog', { name: 'Enemigo' });
  await expect(dialog.getByText('1/80/95/100', { exact: true })).toBeVisible();
  const model = dialog.getByRole('button', { name: /modelo/i }).first();
  await expect(model).toBeVisible();
  for (const text of ['debilidad elemental', 'Sacro', '200%'])
    await expect(
      dialog.getByText(text, { exact: true }).first(),
    ).toBeInViewport({
      ratio: 1,
    });
  const hp = await dialog.getByText('11.400').boundingBox();
  const picture = await model.boundingBox();
  expect(hp && hp.x + hp.width).toBeLessThan(picture?.x ?? 0);
});

for (const path of [PATHS.en.spellList, PATHS.en.enemyList])
  test(`only the sorted column of ${path} has a line`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
    const lines = () =>
      page
        .getByRole('columnheader')
        .evaluateAll(
          (all) =>
            all.filter((cell) => getComputedStyle(cell).boxShadow !== 'none')
              .length,
        );
    expect(await lines()).toBe(0);
    await page.getByRole('button', { name: 'STR' }).tap();
    expect(await lines()).toBe(1);
  });
