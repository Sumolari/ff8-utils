import { expect, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

test('the chocobo forests show their solutions, and the card goes to them', async ({
  page,
}) => {
  await page.goto(PATHS.en.chocobo);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  expect(await accessibilityDefects(page)).toEqual([]);
  const overflow = await page
    .getByRole('main')
    .evaluate((main) => main.scrollWidth - main.clientWidth);
  expect(overflow).toBe(0);
  await page.goto(`${PATHS.en.cardList}#card-81`);
  await page.getByRole('link', { name: 'Show the chocobo quest' }).click();
  await expect(page).toHaveURL(new RegExp(PATHS.en.chocobo));
});
