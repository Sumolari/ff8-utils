import { describe, expect, it } from 'vitest';
import { MESSAGES } from '@/i18n/messages';
import { LANGUAGES } from '@/i18n/routes';
import { BaseStat } from '@/models/stat';
import {
  ALL_ENEMIES,
  columnValue,
  drawSources,
  ENEMIES,
  type EnemyName,
  isAvailable,
  isPresent,
  levelRanges,
  levelsOf,
  statAt,
  storyPeriods,
  WHOLE_GAME,
} from './enemies';
import { isSpell } from './spells';

const allLevels = (enemy: EnemyName) => levelsOf(enemy, WHOLE_GAME);

describe('stats', () => {
  it('follow the formulas of the game', () => {
    expect(statAt(BaseStat.hp, [60, 60, 0, 0], 6)).toBe(1068);
    expect(statAt(BaseStat.str, [28, 2, 130, 100], 6)).toBe(37);
    expect(statAt(BaseStat.vit, [1, 5, 40, 2], 6)).toBe(44);
  });

  it('are at the level of the enemy', () => {
    expect(columnValue('ifrit', 'level', 6)).toBe(6);
    expect(columnValue('ifrit', BaseStat.hp, 6)).toBe(1068);
    expect(columnValue('omega-weapon', BaseStat.hp, 100)).toBe(1_161_000);
  });
});

describe('levels', () => {
  it('come from the battles until the point of the story', () => {
    expect(allLevels('ifrit')).toEqual([6]);
    expect(levelsOf('bomb', { story: 22, average: 40 })).toEqual([5]);
    expect(levelsOf('bomb', { story: 498, average: 40 })).toEqual([
      5, 32, 42, 48, 58,
    ]);
  });

  it('permit an enemy only from its first battle', () => {
    expect(isAvailable('ifrit', { story: 22, average: null })).toBe(false);
    expect(isAvailable('ifrit', { story: 24, average: null })).toBe(true);
  });
});

describe('level ranges', () => {
  const rangesOf = (enemy: EnemyName, levels = allLevels(enemy)) =>
    levelRanges(enemy, ENEMIES[enemy].draw, levels).map(({ from, to }) => [
      from,
      to,
    ]);

  it('join the equal groups', () => {
    expect(levelRanges('norg', ENEMIES.norg.drop, allLevels('norg'))).toEqual([
      { from: 1, to: 27, entries: [[111, 8, 8]] },
    ]);
  });

  it('contain only the levels that the enemy can have', () => {
    expect(rangesOf('ifrit')).toEqual([[6, 6]]);
    expect(rangesOf('bomb')).toEqual([
      [1, 19],
      [20, 29],
      [30, 100],
    ]);
    expect(rangesOf('bomb', [20, 30])).toEqual([
      [20, 20],
      [30, 30],
    ]);
  });
});

it.each([
  ['g-soldier', 65, true],
  ['g-soldier', 170, false],
  ['g-soldier', 255, true],
  ['g-soldier', 498, false],
  ['g-soldier', 1750, true],
  ['g-soldier', 3500, false],
  ['g-soldier', 3800, true],
  ['g-soldier', 4050, false],
  ['esthar-soldier', 290, true],
  ['esthar-soldier', 895, false],
  ['esthar-soldier', 1750, true],
  ['esthar-soldier', 3007, false],
  ['bomb', 4050, true],
] as const)('%s at the story point %i: %s', (enemy, story, expected) => {
  expect(isPresent(enemy, { story, average: null })).toBe(expected);
});

describe('draw sources', () => {
  const find = (story: number, average: number | null) =>
    drawSources('firaga', { story, average }).find(
      ({ enemy }) => enemy === 'bomb',
    );

  it('have the levels at which the enemy has the spell', () => {
    expect(find(22, null)).toBeUndefined();
    expect(find(498, null)).toEqual({
      enemy: 'bomb',
      ranges: [{ from: 30, to: 100 }],
      isInRange: true,
    });
  });

  it('are out of range when the party cannot meet that level', () => {
    expect(find(498, 10)?.isInRange).toBe(false);
    expect(find(498, 40)?.isInRange).toBe(true);
  });
});

it.each(LANGUAGES)(
  'each enemy, item, card and draw has a name in %s',
  (language) => {
    const { cards, enemies, guardianForces, items } = MESSAGES[language];
    for (const enemy of ALL_ENEMIES) {
      const { draw, mug, drop, cards: ownCards } = ENEMIES[enemy];
      expect(enemies[enemy]).toBeTruthy();
      for (const [item] of [...mug, ...drop].flat())
        expect(items).toHaveProperty(String(item));
      for (const card of ownCards) expect(cards).toHaveProperty(String(card));
      for (const name of draw.flat())
        expect(isSpell(name) || name in guardianForces).toBe(true);
    }
  },
);

describe('story periods', () => {
  it('join the points that follow each other', () => {
    expect(storyPeriods('ifrit')).toEqual([[24, 24]]);
    expect(storyPeriods('bite-bug')).toEqual([[0, 4050]]);
    expect(storyPeriods('omega-weapon')).toEqual([[4050, 4050]]);
    expect(storyPeriods('elastoid')).toEqual([
      [290, 290],
      [1750, 1750],
    ]);
    expect(storyPeriods('gim52a')).toEqual([
      [427, 429],
      [858, 894],
      [1750, 1750],
      [3800, 3855],
    ]);
  });

  it('are not empty', () => {
    expect(ALL_ENEMIES.filter((enemy) => !storyPeriods(enemy).length)).toEqual(
      [],
    );
  });
});
