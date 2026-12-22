import { expect, test } from '@playwright/test';

test('the spell filter applies to the other pages', async ({ page }) => {
  await page.goto('/en/junctions/all');
  const ultima = page.getByRole('rowheader', { name: 'Ultima' });
  await expect(ultima).toBeVisible();

  await page.getByRole('button', { name: 'Filter spells' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('checkbox', { name: 'Ultima' }).uncheck();
  await dialog.getByText('Close', { exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(ultima).toHaveCount(0);

  await page.getByRole('button', { name: 'Junctions', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Best junctions' }).click();
  await expect(page).toHaveURL('/en/junctions/best');
  await expect(page.getByRole('grid').first()).toContainText('Full 4800');
  await expect(page.getByText('Ultima')).toHaveCount(0);
});

test('the builder junctions and releases a spell', async ({ page }) => {
  await page.goto('/en/junctions/builder');
  const emptySlots = page.getByRole('button', { name: 'Pick spell' });
  await expect(emptySlots).toHaveCount(19);

  await emptySlots.first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Ultima')).toBeVisible();
  await dialog.getByRole('button', { name: 'Pick spell' }).first().click();
  await expect(dialog).toBeHidden();

  await expect(page.getByText('Ultima 6000')).toBeVisible();
  await expect(emptySlots).toHaveCount(18);

  await page.getByRole('button', { name: 'Release' }).click();
  await expect(emptySlots).toHaveCount(19);
});
