import { expect, type Locator, type Page, test } from '@playwright/test';
import { PATHS, type Page as PageName } from '../src/i18n/routes';

const open = async (page: Page, name: PageName) => {
  await page.goto(PATHS.en[name]);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
};
const selected = (page: Page) => page.evaluate(() => String(getSelection()));
const dragAcross = async (page: Page, element: Locator) => {
  await element.scrollIntoViewIfNeeded();
  const box = await element.boundingBox();
  if (!box) throw new Error('The element is not visible');
  const y = box.y + Math.min(box.height / 2, 12);
  await page.mouse.move(box.x + 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + Math.min(box.width - 4, 200), y, { steps: 6 });
  await page.mouse.up();
};

for (const name of ['chocobo', 'queen'] as const)
  test(`the user can select the text of the guide: ${name}`, async ({
    page,
  }) => {
    await open(page, name);
    await dragAcross(page, page.locator('main li').first());
    expect((await selected(page)).length).toBeGreaterThan(5);
  });

test('a text selection in a row does not open its entry, and a click does', async ({
  page,
}) => {
  await open(page, 'enemyList');
  const row = page.locator('tbody tr', { hasText: 'Bite Bug' }).first();
  const cells = row.locator('td');
  const [first, last] = [
    await cells.nth(1).boundingBox(),
    await cells.nth(3).boundingBox(),
  ];
  if (!first || !last) throw new Error('The row is not visible');
  const y = first.y + first.height / 2;
  await page.mouse.move(first.x + 2, y);
  await page.mouse.down();
  await page.mouse.move(last.x + last.width - 2, y, { steps: 6 });
  await page.mouse.up();
  expect(await selected(page)).toMatch(/\d+\s+\d+/);
  await expect(row.getByRole('button')).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  await cells.nth(1).click();
  await expect(row.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
  await dragAcross(page, page.getByRole('heading', { name: 'Bite Bug' }));
  expect(await selected(page)).toContain('Bite');
});

for (const name of ['builder', 'team', 'arena', 'solver'] as const)
  test(`a page with drag and drop has no text selection: ${name}`, async ({
    page,
  }) => {
    await open(page, name);
    await dragAcross(page, page.locator('main h2, main p').first());
    expect(await selected(page)).toBe('');
  });

test('the movement of a map in a guide does not select text', async ({
  page,
}) => {
  await open(page, 'chocobo');
  const map = page.getByRole('group', {
    name: 'Map of the world',
    exact: true,
  });
  await dragAcross(page, map);
  await map.hover();
  await page.mouse.down();
  await page.mouse.move(20, 200, { steps: 6 });
  await page.mouse.up();
  expect(await selected(page)).toBe('');
});
