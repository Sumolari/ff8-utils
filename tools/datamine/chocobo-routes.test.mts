import { expect, it } from 'vitest';
import type { Point } from './chocobo-routes.mts';
import routesJson from './output/chocobo-routes.json' with { type: 'json' };
import worldMap from './output/world-map.json' with { type: 'json' };

const routes = Object.entries(routesJson as unknown as Record<string, Point[]>);
const FIELDS: Record<string, number> = {
  beginner: 287,
  basics: 288,
  roaming: 289,
  solitude: 292,
  fun: 293,
  enclosed: 291,
};
const SANCTUARY = 290;
/** The distance between two points, and the difference that the smooth line can have. */
const LONGEST_STEP = 13;
const NEAR = 12;

const placeOf = (field: number): Point => {
  const entrance = worldMap.entrances.find((other) => other.field === field);
  if (!entrance) throw new Error(`The map does not have the field ${field}`);
  return [entrance.x, entrance.y];
};
const distance = ([a, b]: Point, [c, d]: Point) => Math.hypot(a - c, b - d);

it('has the way from each forest', () => {
  expect(Object.keys(FIELDS)).toEqual(routes.map(([name]) => name));
});

it.each(routes)('goes from the forest to the Sanctuary: %s', (name, points) => {
  expect(distance(points[0], placeOf(FIELDS[name]))).toBeLessThan(NEAR);
  expect(distance(points.at(-1) as Point, placeOf(SANCTUARY))).toBeLessThan(
    NEAR,
  );
  for (let i = 1; i < points.length; i++)
    expect(distance(points[i], points[i - 1])).toBeLessThan(LONGEST_STEP);
});

it.each(
  routes.filter(([name]) => ['solitude', 'fun', 'enclosed'].includes(name)),
)('goes along the sea at the wall of Esthar: %s', (_, points) => {
  // The east coast of the Great Plains of Esthar, at the south and at the north.
  const besideWall = points.filter(([x, y]) => x > 1700 && y > 740 && y < 960);
  expect(besideWall.length).toBeGreaterThan(10);
  for (const [x, y] of besideWall)
    expect(x).toBeGreaterThan(y > 900 ? 1800 : 1815);
});

it('has the entrance of each forest on its trees, and not on the town of the same segment', () => {
  expect(placeOf(289)).toEqual([1430, 266]);
  expect(placeOf(891)[1]).toBeGreaterThan(300);
});
