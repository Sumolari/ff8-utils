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

test('the menu opens a page and the list opens the details', async ({
  page,
}) => {
  await page.goto(PATHS.es.builder);
  await page.getByRole('button', { name: 'Menú' }).tap();
  await page.getByRole('link', { name: 'Todos los enlaces' }).tap();
  await expect(page).toHaveURL(PATHS.es.all);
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
  await page.goto(PATHS.en.all);
  const first = page.locator('tbody tr').first();
  const strength = page.getByRole('button', { name: 'STR', exact: true });
  await expect(first).toHaveText(/^Aero.*300$/s, { useInnerText: true });
  await strength.tap();
  await expect(first).toHaveText(/^Ultima.*100$/s, { useInnerText: true });
  await strength.tap();
  await expect(first).toHaveText(/^Aero.*17$/s, { useInnerText: true });
});
