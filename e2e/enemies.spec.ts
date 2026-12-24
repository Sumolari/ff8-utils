import { expect, type Page, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';

/** The boxes of the title and the list of a group of the panel. */
async function boxesOf(page: Page, title: string) {
  const heading = page.getByRole('heading', { name: title, exact: true });
  await expect(heading).toBeVisible();
  return heading.evaluate(async ({ parentElement }) => {
    await document.fonts.ready;
    const visibleTitle = (box: Element) =>
      [...box.children].find(
        (child) => child.getBoundingClientRect().width > 1,
      );
    const boxes = [...(parentElement?.querySelectorAll('h4, li, p') ?? [])];
    return boxes.map((box) => {
      const range = document.createRange();
      range.selectNodeContents(box);
      const { left, right, top } =
        box.localName === 'li'
          ? box.getBoundingClientRect()
          : (visibleTitle(box) ?? range).getBoundingClientRect();
      return { left, right, top };
    });
  });
}

for (const enemy of ['buel', 'cockatrice', 'adamantoise', 't-rexaur'])
  test(`the resistances of ${enemy} do not use the space of its weaknesses`, async ({
    page,
  }, { project }) => {
    await page.goto(`${PATHS.es.enemyList}#${enemy}`);
    const resistances = await boxesOf(page, 'Resistencia elemental');
    const weaknesses = await boxesOf(page, 'Debilidad elemental');

    if (enemy === 'cockatrice' && project.name === 'tablet') {
      expect(weaknesses[0].top).toBeGreaterThan(resistances[0].top + 20);
      return;
    }
    expect(weaknesses[0].top).toBeCloseTo(resistances[0].top, 0);
    expect(Math.max(...resistances.map(({ right }) => right))).toBeLessThan(
      Math.min(...weaknesses.map(({ left }) => left)),
    );
  });

test('each kind of name has one color in the scripts', async ({ page }) => {
  await page.goto(`${PATHS.en.enemyList}#ultimecia-with-griever`);
  const colorsOf = (name: string) =>
    page
      .getByText(name, { exact: true })
      .and(page.locator('li span'))
      .evaluateAll((all) => [
        ...new Set(all.map((element) => getComputedStyle(element).color)),
      ]);
  await expect(page.getByText('Invincible').first()).toBeAttached();
  const [character, status] = [
    await colorsOf('Rinoa'),
    await colorsOf('Invincible'),
  ];
  expect(character).toHaveLength(1);
  expect(status).toHaveLength(1);
  expect(await colorsOf('Reflect')).toEqual(status);
  expect(await colorsOf('Squall')).toEqual(character);
});
