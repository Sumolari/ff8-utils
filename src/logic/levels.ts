const { min, max, trunc } = Math;
export const HIGHEST_LEVEL = 100;
/** The code 251 never gives more than this level. */
const BOSS_LIMIT = 65;
const BOSS_SPREAD = [-3, -2, -1, 0, 1, 2, 3];

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
const limit = (level: number, highest = HIGHEST_LEVEL) =>
  min(max(level, 1), highest);

export const ANY_AVERAGE = range(1, HIGHEST_LEVEL);
export const isLevel = (value: unknown): value is number =>
  Number.isInteger(value) && limit(value as number) === value;

/** The average level of the party. The game ignores the fraction. */
export const averageLevel = (levels: number[]) =>
  levels.length
    ? trunc(levels.reduce((sum, level) => sum + level, 0) / levels.length)
    : null;

/** The game adds or subtracts one fifth of the average. It never uses a value between them. */
const aroundParty = (average: number) => {
  const fifth = trunc(average / 5);
  return [limit(average - fifth), limit(average + fifth)];
};

/**
 * The levels that the game can give to an enemy, from the level code of its battle and the average
 * level of the party. This is the code of the battle file of the PlayStation disc (file 25 of the
 * root, offsets 0xed04 to 0xf080). No battle uses the code 253.
 */
export const possibleLevels = (code: number, average: number): number[] => {
  if (code <= 100) return [code];
  if (code <= 200)
    return aroundParty(average).map((level) => min(level, code - 100));
  if (code <= 250)
    return aroundParty(average).map((level) => limit(level + code - 200));
  if (code === 251)
    return BOSS_SPREAD.map((change) => limit(average + change, BOSS_LIMIT));
  if (code === 252) return ANY_AVERAGE;
  if (code === 254) return [average];
  return aroundParty(average);
};

const LEVELS_OF_CODES = new Map<number, number[]>();
/** The levels that a level code gives with all the averages. */
export const allLevelsOf = (code: number) => {
  let levels = LEVELS_OF_CODES.get(code);
  if (!levels) {
    levels = [
      ...new Set(
        ANY_AVERAGE.flatMap((average) => possibleLevels(code, average)),
      ),
    ];
    LEVELS_OF_CODES.set(code, levels);
  }
  return levels;
};
