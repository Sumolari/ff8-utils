import { expect, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

test('the quest of the Queen of Cards goes to a player and to a card', async ({
  page,
}) => {
  await page.goto(PATHS.en.queen);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  expect(await accessibilityDefects(page)).toEqual([]);
  await page.getByRole('link', { name: /^Flo/ }).click();
  await expect(page).toHaveURL(new RegExp(PATHS.en.playerList));
  await page.goto(`${PATHS.en.cardList}#card-104`);
  await page.getByRole('link', { name: 'Show the full quest' }).click();
  await expect(page).toHaveURL(new RegExp(PATHS.en.queen));
});

test('the texts of the quest go to the places and the players', async ({
  page,
}) => {
  await page.goto(PATHS.en.queen);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.getByRole('link', { name: 'Balamb', exact: true }).first().click();
  await expect(page).toHaveURL(new RegExp(PATHS.en.zoneList));
  await expect(
    page.getByRole('heading', { level: 3, name: /Town Square/ }),
  ).toBeVisible();
  await page.goBack();
  await page.getByRole('link', { name: 'her son' }).first().click();
  await expect(page).toHaveURL(new RegExp(PATHS.en.playerList));
  await expect(
    page.getByRole('heading', { level: 3, name: /Dollet/ }),
  ).toBeVisible();
});
