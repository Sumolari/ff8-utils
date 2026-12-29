import { expect, type Page, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

const { abilityList, gfList } = PATHS.en;
const STATES = {
  all: { story: 1750 },
  hidden: { story: 65, spoilers: false },
};

const open = async (page: Page, path: string, state: object) => {
  await page.addInitScript((value) => {
    localStorage.setItem('ff8-utils.state', JSON.stringify(value));
  }, state);
  await page.goto(path);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
};

for (const [name, state] of Object.entries(STATES))
  for (const path of [
    abilityList,
    gfList,
    `${abilityList}#ability-94`,
    `${abilityList}#ability-99`,
    `${gfList}#shiva`,
    `${gfList}#brothers`,
    `${gfList}#doomtrain`,
  ])
    test(`${path} has no defects (${name})`, async ({ page }) => {
      await open(page, path, state);
      if (path.includes('#'))
        await expect(page.getByRole('heading', { level: 3 })).toBeVisible();
      expect(await accessibilityDefects(page)).toEqual([]);
      const { scroll, width } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        width: window.innerWidth,
      }));
      expect(scroll).toBeLessThanOrEqual(width);
    });

test('an ability opens its Guardian Force, and the model opens large', async ({
  page,
}) => {
  await open(page, `${abilityList}#ability-99`, STATES.all);
  await page.getByRole('link', { name: 'Ifrit' }).click();
  const dialog = page.getByRole('dialog', { name: 'Guardian Force' });
  await expect(dialog.getByRole('heading', { level: 3 })).toHaveText('Ifrit');
  await page
    .getByRole('button', { name: 'Show the 3D model of Ifrit' })
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Ifrit' }).last(),
  ).toBeVisible();
});
