import { describe, expect, it } from 'vitest';
import { averageLevel, possibleLevels } from './levels';

describe('possible levels', () => {
  it.each([
    ['an exact level', 6, 40, [6]],
    ['the party with a limit', 120, 10, [8, 12]],
    ['the party with a limit below its level', 120, 40, [20, 20]],
    ['some levels more than the party', 210, 40, [42, 58]],
    ['the level of the party', 254, 40, [40]],
    ['one fifth less or more than the party', 255, 25, [20, 30]],
    ['one fifth without its fraction', 255, 9, [8, 10]],
    ['not more than 100', 255, 100, [80, 100]],
  ])('%s', (_, code, average, levels) => {
    expect(possibleLevels(code, average)).toEqual(levels);
  });

  it('are near the party but not above 65 for the last enemies', () => {
    expect(possibleLevels(251, 40)).toEqual([37, 38, 39, 40, 41, 42, 43]);
    expect(Math.max(...possibleLevels(251, 100))).toBe(65);
  });

  it('are all the levels in the last castle', () => {
    expect(possibleLevels(252, 1)).toHaveLength(100);
  });
});

it('the average level has no fraction', () => {
  expect(averageLevel([10, 11, 11])).toBe(10);
  expect(averageLevel([])).toBeNull();
});
