import { expect, it } from 'vitest';
import { cut, FORESTS } from './chocobo-forests.mts';
import type { Vector } from './field-scenes.mts';
import forests from './output/chocobo-forests.json' with { type: 'json' };

it('removes the part of a triangle that is out of an area', () => {
  const triangle: Vector[] = [
    [0, 0, 0],
    [10, 0, 0],
    [0, 10, 0],
  ];
  expect(cut(triangle, ([x]) => x - 5)).toEqual([
    [5, 0, 0],
    [10, 0, 0],
    [5, 5, 0],
  ]);
  expect(cut(triangle, ([x]) => x - 20)).toEqual([]);
  expect(cut(triangle, ([x]) => x + 1)).toEqual(triangle);
});

it('has a drawing for each area of the forests', () => {
  expect(Object.keys(forests)).toEqual(Object.keys(FORESTS));
  for (const [name, { steps, items }] of Object.entries(forests)) {
    expect(steps, name).toHaveLength(FORESTS[name].steps.length);
    for (const path of [...steps, items]) expect(path, name).toMatch(/^M.+Z$/);
  }
});
