import { expect, test } from '@playwright/test';
import { accessibilityDefects } from './accessibility';

const PATH = '/en/guardian-forces/team-builder';

test('a new player opens a shared build and selects the spoilers', async ({
  page,
  browser,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'ff8-utils.state',
      JSON.stringify({
        story: 4050,
        fighters: ['squall', 'rinoa', 'irvine'],
        team: { members: { squall: { gfs: ['ifrit'] } } },
      }),
    ),
  );
  await page.goto(PATH);
  await page.getByRole('button', { name: 'Share' }).click();
  const link = await page.getByLabel('Link to the build').inputValue();

  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  const other = await context.newPage();
  await other.goto(link);
  const offer = other.getByRole('dialog', { name: 'Shared build' });
  await expect(offer).toBeVisible();
  await other.waitForLoadState('networkidle');
  await expect(other.getByRole('dialog')).toHaveCount(1);
  expect(await accessibilityDefects(other)).toEqual([]);

  await other
    .getByRole('button', { name: 'I want to select my story point' })
    .click();
  await expect(other.getByText(/^You cannot have all this team/)).toBeVisible();
  expect(await accessibilityDefects(other)).toEqual([]);
  await other.getByRole('button', { name: 'Back' }).click();
  await other
    .getByRole('button', { name: /until this team is possible/ })
    .click();
  await expect(other.getByRole('dialog')).toHaveCount(0);
  await expect(
    other.getByRole('button', { name: /^Squall/ }).first(),
  ).not.toContainText('No GFs');
  await other.reload();
  await other.waitForLoadState('networkidle');
  await expect(other.getByRole('dialog')).toHaveCount(0);
  await context.close();
});
