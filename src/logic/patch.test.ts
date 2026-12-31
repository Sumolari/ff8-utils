import { expect, it } from 'vitest';
import { applyPatch, differences } from './patch';

const FIRST = { a: 1, b: { c: [1, 2, 3], d: 'x' }, e: [{ f: null }], g: 0 };
const SECOND = { a: 1, b: { c: [1, 5], d: 'x' }, e: [{ f: 2 }], h: [0] };

it('has only the values that are different', () => {
  expect(differences(FIRST, FIRST)).toEqual({});
  expect(differences(FIRST, SECOND)).toEqual({
    b: { c: [[1, 5]] },
    e: { 0: { f: [2] } },
    g: 0,
    h: [[0]],
  });
});

it('changes the object itself, and can restore it', () => {
  const data = structuredClone(FIRST);
  const { b } = data;
  const undo = applyPatch(data, differences(FIRST, SECOND));
  expect(data).toEqual(SECOND);
  expect(data.b).toBe(b);
  applyPatch(data, undo);
  expect(data).toEqual(FIRST);
});

it('refuses a list with a different length', () => {
  expect(() => differences([1], [1, 2])).toThrow('length');
});
