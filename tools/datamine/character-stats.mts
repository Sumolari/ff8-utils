// Decode the numbers with which the game calculates the stats of the characters.
import { sectionOf } from './tables.mts';

const CHARACTERS = 'squall zell irvine quistis rinoa selphie seifer edea'.split(
  ' ',
);
const CHARACTER_SECTION = 6;
const CHARACTER_SIZE = 36;
const HP_VALUES = 8;
const HP_VALUE_COUNT = 3;
const OTHER_VALUES = 12;
const OTHER_VALUE_COUNT = 4;
/** The order of the kernel. The evasion and the accuracy do not come from the character. */
const CURVES = ['str', 'vit', 'mag', 'spr', 'spd', 'luck'];

const WEAPON_SECTION = 4;
const WEAPON_SIZE = 12;
const WEAPON_OWNER = 4;
const WEAPON_HIT = 7;
const WEAPON_STR = 8;

export function characterStats(kernel: Buffer) {
  const data = sectionOf(kernel, CHARACTER_SECTION);
  return Object.fromEntries(
    CHARACTERS.map((name, i) => {
      const entry = data.subarray(CHARACTER_SIZE * i, CHARACTER_SIZE * (i + 1));
      const values = (start: number, count: number) => [
        ...entry.subarray(start, start + count),
      ];
      return [
        name,
        {
          hp: values(HP_VALUES, HP_VALUE_COUNT),
          ...Object.fromEntries(
            CURVES.map((stat, j) => [
              stat,
              values(OTHER_VALUES + OTHER_VALUE_COUNT * j, OTHER_VALUE_COUNT),
            ]),
          ),
        },
      ];
    }),
  );
}

/** The weapons of the characters of the site. The first ones are in the order of the shops. */
export function weaponStats(kernel: Buffer) {
  const data = sectionOf(kernel, WEAPON_SECTION);
  return Array.from({ length: data.length / WEAPON_SIZE }, (_, i) => {
    const entry = data.subarray(WEAPON_SIZE * i, WEAPON_SIZE * (i + 1));
    return {
      owner: CHARACTERS[entry[WEAPON_OWNER]],
      str: entry[WEAPON_STR],
      hit: entry[WEAPON_HIT],
    };
  }).filter(({ owner }) => owner);
}
