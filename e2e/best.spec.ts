import { expect, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';

for (const [width, height] of [
  [1240, 770],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
])
  test(`the best junctions fit in ${width} × ${height}`, async ({ page }, {
    project,
  }) => {
    test.skip(project.name !== 'computer', 'The other screens scroll.');
    await page.setViewportSize({ width, height });
    await page.goto(PATHS.es.best);
    const lists = page.getByRole('main').getByRole('region');
    await expect(lists).toHaveCount(14);
    for (const list of await lists.all())
      await expect(list).toBeInViewport({ ratio: 1 });
    const spell = page.getByRole('region', { name: 'Magia', exact: true });
    const box = await spell.boundingBox();
    expect(box && box.x + box.width).toBeGreaterThan(width - 30);
    expect(box?.y).toBeLessThan(100);

    await page.getByRole('button', { name: 'Artema' }).first().click();
    await expect(spell).toContainText('Defensa Elemental');
    const isCut = await spell.evaluate((panel) => {
      const { right } = panel.getBoundingClientRect();
      return [...panel.querySelectorAll('*:not(img)')].some(
        (element) =>
          element.checkVisibility({ visibilityProperty: true }) &&
          element.getBoundingClientRect().right > right,
      );
    });
    expect(isCut).toBe(false);
  });
