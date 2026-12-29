import { expect, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';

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
  await expect(page).toHaveURL(PATHS.en.enemyList);
});

test('a link to a different page goes back to the selection', async ({
  page,
}) => {
  await page.goto(`${PATHS.en.cardList}#card-104`);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const card = page.getByRole('heading', { level: 3, name: /Irvine/ });
  await expect(card).toBeVisible();
  await page.getByRole('link', { name: /^Flo/ }).click();
  await expect(page).toHaveURL(PATHS.en.playerList);
  await expect(
    page.getByRole('heading', { level: 3, name: /Flo/ }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(PATHS.en.cardList);
  await expect(card).toBeVisible();
});
