import { expect, test } from '@playwright/test';
import { PATHS, type Page as PageName } from '../src/i18n/routes';

test('the browser goes back to the previous selections of a list', async ({
  page,
}, { project }) => {
  await page.goto(PATHS.en.enemyList);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const isPhone = project.name === 'phone';
  const heading = (name: string) =>
    page.getByRole('heading', { level: 3, name, exact: true });
  const select = async (name: string, enemy: string) => {
    await page.locator(`tr[data-name="${name}"]`).click();
    await expect(heading(enemy)).toBeVisible();
  };
  await select('bite-bug', 'Bite Bug');
  if (isPhone) {
    await page.goBack();
    await expect(heading('Bite Bug')).toHaveCount(0);
    await page.goForward();
    await expect(heading('Bite Bug')).toBeVisible();
    return;
  }
  await select('bomb', 'Bomb');
  await page.goBack();
  await expect(heading('Bite Bug')).toBeVisible();
  await page.goForward();
  await expect(heading('Bomb')).toBeVisible();
  await expect(page).toHaveURL(`${PATHS.en.enemyList}#bomb`);
});

const SELECTIONS: [PageName, string, string][] = [
  ['spellList', '#ultima', 'Ultima'],
  ['best', '#ultima', 'Ultima'],
  ['enemyList', '#bomb', 'Bomb'],
  ['gfList', '#ifrit', 'Ifrit'],
  ['abilityList', '#ability-1', 'HP-J'],
  ['itemList', '#item-1', 'Potion'],
  ['shopList', '#shop-1', 'Shop, Balamb'],
  ['shopMatrix', '#shop-1', 'Shop, Balamb'],
  ['cardList', '#card-104', 'Irvine'],
  ['playerList', '#player-10', 'Cafeteria Lady'],
  ['zoneList', '#zone-93', 'Town Square'],
  ['pointList', '#point-10', 'Silence'],
  ['map', '#zone-17', 'Shenand Hill'],
];
for (const [name, hash, title] of SELECTIONS)
  test(`the address of ${name} has the selection`, async ({ page }, {
    project,
  }) => {
    const path = `${PATHS.en[name]}${hash}`;
    const heading = page
      .getByRole('heading', { level: 3, name: title })
      .first();
    await page.goto(path);
    if (name !== 'map' || project.name !== 'phone')
      await expect(heading).toBeVisible();
    if (name === 'map' && project.name === 'phone') return;
    await expect(page).toHaveURL(path);
    await page.reload();
    await expect(heading).toBeVisible();
    await expect(page).toHaveURL(path);
  });

test('a copied address shows the selection to a different user', async ({
  browser,
  page,
}) => {
  await page.goto(PATHS.en.enemyList);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.locator('tr[data-name="bomb"]').click();
  await expect(page).toHaveURL(`${PATHS.en.enemyList}#bomb`);
  const other = await browser.newContext();
  const shared = await other.newPage();
  await shared.goto(page.url());
  await expect(
    shared.getByRole('heading', { level: 3, name: 'Bomb' }),
  ).toBeVisible();
  await shared.evaluate(() => {
    location.hash = '#bite-bug';
  });
  await expect(
    shared.getByRole('heading', { level: 3, name: 'Bite Bug' }),
  ).toBeVisible();
  await expect(shared).toHaveURL(`${PATHS.en.enemyList}#bite-bug`);
  await other.close();
});
