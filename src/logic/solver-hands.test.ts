import { expect, it } from 'vitest';
import { randomFrom } from './solver';
import { createHands } from './solver-hands';

const match = {
  rules: [],
  elements: [],
  hand: [],
  rivalHand: [5],
  unknown: 2,
  board: [],
  isUserFirst: true,
  levels: [1, 5],
};

it('gives each possible hand one time, and their chances add up to 1', () => {
  const [group] = createHands(match);
  // Level 1 has 11 cards and one is known. PuPu, of level 5, is unique.
  expect(group.size).toBe((20 * 19) / 2);
  const found = new Set<string>();
  let sum = 0;
  for (let index = 0; index < group.size; index++) {
    const { hand, weight } = group.at(index, randomFrom(index));
    expect(hand[0]).toBe(5);
    expect(new Set(hand).size).toBe(3);
    found.add(hand.toSorted((a, b) => a - b).join());
    sum += weight;
  }
  expect(found.size).toBe(group.size);
  expect(sum).toBeCloseTo(1);
});

it('separates the hands with the unique card', () => {
  const groups = createHands({ ...match, unique: { id: 107, percent: 30 } });
  expect(groups.map(({ probability }) => probability)).toEqual([0.3, 0.7]);
  expect(groups.map(({ size }) => size)).toEqual([20, 190]);
  expect(groups[0].at(3, randomFrom(1)).hand).toContain(107);
});
