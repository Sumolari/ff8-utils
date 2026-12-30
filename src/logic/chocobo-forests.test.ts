import { describe, expect, it } from 'vitest';
import { MESSAGES } from '@/i18n/messages';
import { LANGUAGES } from '@/i18n/routes';
import { CHICOBO_CARD, FORESTS, SANCTUARY } from './chocobo-forests';
import { SCENES } from './scenes';
import { zoneAt } from './world-map';

const pointsOf = (path: string) =>
  [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [+x, +y]);

describe('the chocobo forests', () => {
  it('have their place on the map of the world', () => {
    for (const { place, position } of [...FORESTS, SANCTUARY])
      expect(zoneAt(position)?.id).toBe(place);
  });

  it('have areas on their pictures, and each line goes to its area', () => {
    for (const { id, scene, steps, items } of FORESTS)
      for (const { path, target } of [...steps, items]) {
        const points = pointsOf(path);
        expect(points.length, id).toBeGreaterThan(2);
        for (const axis of [0, 1] as const) {
          const values = points.map((point) => point[axis]);
          expect(target[axis], id).toBeGreaterThanOrEqual(Math.min(...values));
          expect(target[axis], id).toBeLessThanOrEqual(Math.max(...values));
          expect(target[axis], id).toBeLessThan(SCENES[scene].size[axis]);
        }
      }
  });

  it('show all their labels in their part of the picture', () => {
    for (const { id, center, part, steps, items } of FORESTS)
      for (const { label } of [...steps, items])
        for (const axis of [0, 1] as const)
          expect(Math.abs(label[axis] - center[axis]), id).toBeLessThan(
            part[axis] / 2 - 10,
          );
  });

  it('have hidden items, and the last one has the card', () => {
    expect(
      FORESTS.map(({ gift }) => gift.items.map(({ item }) => item)),
    ).toEqual([[24], [27], [22, 26], [23, 28], [28, 27, 29], [28, 26, 29]]);
    expect(CHICOBO_CARD).toBe(81);
  });

  it.each(LANGUAGES)('have a text for each step: %s', (language) => {
    const { forests } = MESSAGES[language].chocoboTexts;
    for (const { id, steps } of FORESTS)
      expect(forests[id].steps, id).toHaveLength(steps.length);
  });
});
