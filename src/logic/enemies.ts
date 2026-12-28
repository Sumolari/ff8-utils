import data from '@/data/enemies.json';
import type { Element } from '@/models/element';
import type { SpellName } from '@/models/spell';
import { BaseStat } from '@/models/stat';
import type { Status } from '@/models/status';
import { allLevelsOf, possibleLevels } from './levels';
import { ALL_POINTS, nextPoint } from './story';

export type EnemyName = keyof typeof data;
export const ENEMY_STATS = [
  BaseStat.hp,
  BaseStat.str,
  BaseStat.vit,
  BaseStat.mag,
  BaseStat.spr,
  BaseStat.spd,
  BaseStat.eva,
] as const;
export type EnemyStat = (typeof ENEMY_STATS)[number];
export type EnemyColumn = 'level' | EnemyStat;
export const ENEMY_COLUMNS: readonly EnemyColumn[] = ['level', ...ENEMY_STATS];

export type Curve = [a: number, b: number, c: number, d: number];
type ItemStack = [item: number, smallest: number, largest: number];
/** The low, medium and high levels. */
type ByLevelGroup<T> = [T, T, T];
type Appearance = [from: number, levelCode: number];
interface Enemy {
  stats: Record<EnemyStat, Curve>;
  /** The story value from which the player finds the enemy with a level code. */
  appearances: Appearance[];
  /** The first level of each group. */
  levelGroups: ByLevelGroup<number>;
  /** The damage in percent, only for the elements without normal damage (100%). */
  elements: Partial<Record<Element, number>>;
  /** The resistance in percent, only for the statuses without immunity. */
  statuses: Partial<Record<Status, number>>;
  draw: ByLevelGroup<string[]>;
  mug: ByLevelGroup<ItemStack[]>;
  drop: ByLevelGroup<ItemStack[]>;
  cards: number[];
  /** Boss: each battle occurs one time. Optional: a boss that the player can miss. Story: several battles, but only in parts of the story. */
  encounter?: 'boss' | 'optional' | 'story';
  /** The parts of the story with the enemy. Without them, the player can always find it after the first time. */
  periods?: [from: number, until: number][];
  /** The disc has no model for one part of the last enemy. */
  hasModel: boolean;
}

export const ENEMIES = data as unknown as Record<EnemyName, Enemy>;
export const ALL_ENEMIES = Object.keys(data) as EnemyName[];

export const isEnemy = (value: string): value is EnemyName =>
  Object.hasOwn(data, value);

const { trunc } = Math;
const isAttackStat = (stat: EnemyStat) =>
  stat === BaseStat.str || stat === BaseStat.mag;

/**
 * The formulas of the game, with its integer divisions. The game stores each stat in one byte, so a
 * negative value starts again from 255.
 * https://github.com/HobbitDur/FF8ModdingWiki (Battle/Model Sections/InformationStats.md)
 */
export const statAt = (stat: EnemyStat, curve: Curve, level: number) => {
  const [a, b, c, d] = curve;
  if (stat === BaseStat.hp)
    return (
      trunc((a * level ** 2) / 20) +
      a * level +
      10 * b +
      100 * c * level +
      1000 * d
    );
  const value = isAttackStat(stat)
    ? trunc(
        (c +
          trunc((level * a) / 10) +
          trunc(level / b) -
          trunc(trunc(level ** 2 / d) / 2)) /
          4,
      )
    : c + level * a + trunc(level / b) - trunc(level / d);
  return Math.min(255, value) & 255;
};

/** What the player told us about the game. */
export interface Situation {
  story: number;
  /** The average level of the party. Without it, all the averages are possible. */
  average: number | null;
}
export const WHOLE_GAME: Situation = { story: Infinity, average: null };

export const isAvailable = (enemy: EnemyName, { story }: Situation) =>
  ENEMIES[enemy].appearances.some(([from]) => from <= story);

/** The player can find the enemy between the story point and the next one. */
export const isPresent = (enemy: EnemyName, { story }: Situation) => {
  const next = nextPoint(story);
  return (
    ENEMIES[enemy].periods?.some(
      ([from, until]) => from < next && until > story,
    ) ?? isAvailable(enemy, { story, average: null })
  );
};

/** The first and the last story point of each part of the story with the enemy. */
export const storyPeriods = (enemy: EnemyName) => {
  const periods: [first: number, last: number][] = [];
  let isOpen = false;
  for (const story of ALL_POINTS) {
    const isFound = isPresent(enemy, { story, average: null });
    if (isFound && isOpen) periods[periods.length - 1][1] = story;
    else if (isFound) periods.push([story, story]);
    isOpen = isFound;
  }
  return periods;
};

/** The story value from which the player finds the enemy. */
export const firstStory = (enemy: EnemyName) =>
  Math.min(...ENEMIES[enemy].appearances.map(([from]) => from));

/** The story value at which an enemy that is not present comes, for the first time or again. */
const nextStory = (enemy: EnemyName, situation: Situation) => {
  if (isPresent(enemy, situation)) return undefined;
  const starts = ENEMIES[enemy].periods?.map(([from]) => from) ?? [
    firstStory(enemy),
  ];
  return starts.find((from) => from > situation.story);
};

/** The enemies that are not present and that come later, in the order of the story. */
export const laterEnemies = (situation: Situation): EnemyName[] =>
  ALL_ENEMIES.flatMap((enemy) => {
    const story = nextStory(enemy, situation);
    return story === undefined ? [] : [{ enemy, story }];
  })
    .sort((a, b) => a.story - b.story)
    .map(({ enemy }) => enemy);

/** The levels that the enemy can have, in order. */
export const levelsOf = (
  enemy: EnemyName,
  { story, average }: Situation,
): number[] => {
  const { appearances } = ENEMIES[enemy];
  const known = appearances.filter(([from]) => from <= story);
  const levels = (known.length ? known : appearances).flatMap(([, code]) =>
    average === null ? allLevelsOf(code) : possibleLevels(code, average),
  );
  return [...new Set(levels)].sort((a, b) => a - b);
};

/** The value of a column, at a level of the enemy. */
export const columnValue = (
  enemy: EnemyName,
  column: EnemyColumn,
  level: number,
) =>
  column === 'level'
    ? level
    : statAt(column, ENEMIES[enemy].stats[column], level);

const HIGHEST = new Map<EnemyColumn, number>();
const highestOf = (column: EnemyColumn) => {
  let highest = HIGHEST.get(column);
  if (highest === undefined) {
    highest = Math.max(
      ...ALL_ENEMIES.map((enemy) =>
        columnValue(enemy, column, levelsOf(enemy, WHOLE_GAME).at(-1) ?? 1),
      ),
    );
    HIGHEST.set(column, highest);
  }
  return highest;
};

/** The value from 0 to 1, in relation to the highest one of all the enemies. */
export const relativeValue = (column: EnemyColumn, value: number) =>
  value / highestOf(column);

export interface LevelRange<T> {
  from: number;
  to: number;
  entries: T[];
}

/** The entries of each level group that the levels can get. Equal groups that touch are one range. */
export const levelRanges = <T>(
  enemy: EnemyName,
  groups: ByLevelGroup<T[]>,
  levels: number[],
): LevelRange<T>[] => {
  const { levelGroups } = ENEMIES[enemy];
  const ranges: LevelRange<T>[] = [];
  groups.forEach((entries, group) => {
    const end = levelGroups[group + 1] ?? Infinity;
    const inGroup = levels.filter(
      (level) => level >= levelGroups[group] && level < end,
    );
    if (!inGroup.length) return;
    const to = Math.max(...inGroup);
    const last = ranges.at(-1);
    if (last && JSON.stringify(last.entries) === JSON.stringify(entries))
      last.to = to;
    else ranges.push({ from: Math.min(...inGroup), to, entries });
  });
  return ranges.filter(({ entries }) => entries.length > 0);
};

/** The scripts compare the number of the group, from 0 to 2, and not the level. */
export const levelGroupOf = (enemy: EnemyName, level: number) =>
  ENEMIES[enemy].levelGroups.findLastIndex((first) => level >= first);

/** The spells and the Guardian Forces that an enemy has at some levels. */
export const drawsAt = (enemy: EnemyName, levels: number[]): string[] =>
  levelRanges(enemy, ENEMIES[enemy].draw, levels).flatMap(
    ({ entries }) => entries,
  );

export interface DrawSource {
  enemy: EnemyName;
  /** The levels at which the enemy has the spell. */
  ranges: { from: number; to: number }[];
  /** The party meets the enemy at one of these levels. */
  isInRange: boolean;
}

/** The enemies that have a spell to draw. Without a list, they are the available ones. */
export const drawSources = (
  spell: SpellName,
  situation: Situation,
  enemies = ALL_ENEMIES.filter((enemy) => isAvailable(enemy, situation)),
): DrawSource[] =>
  enemies.flatMap((enemy) => {
    const hasSpell = ENEMIES[enemy].draw.map((names) =>
      names.includes(spell) ? [spell] : [],
    ) as ByLevelGroup<SpellName[]>;
    const rangesAt = (average: number | null) =>
      levelRanges(
        enemy,
        hasSpell,
        levelsOf(enemy, { ...situation, average }),
      ).map(({ from, to }) => ({ from, to }));
    const ranges = rangesAt(null);
    return ranges.length
      ? [
          {
            enemy,
            ranges,
            isInRange: rangesAt(situation.average).length > 0,
          },
        ]
      : [];
  });
