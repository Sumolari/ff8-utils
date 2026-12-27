// Decode the abilities and the Guardian Forces, their affinity and the objects that change them.
import { findTable } from './disc.mts';
import { AFFINITY_UNIT, SPELL_KEYS, sectionOf, textsOf } from './tables.mts';
import type { Decode } from './text.mts';

export const GF_COUNT = 16;
const GF_SECTION = 2;
const GF_SIZE = 132;
const GF_TEXTS = 33;
const GF_ELEMENT = 13;
const GF_ABILITIES = 28;
const GF_SLOTS = 21;
const GF_AFFINITY = 112;
const SPELL_SECTION = 1;
const SPELL_SIZE = 60;
const SPELL_AFFINITY = 42;

/** The bits of the elements in the kernel. */
const ELEMENTS = [
  'fire',
  'ice',
  'thunder',
  'earth',
  'poison',
  'wind',
  'water',
  'holy',
];

export const ABILITY_KINDS = [
  'junction',
  'command',
  'stat',
  'character',
  'party',
  'gf',
  'menu',
] as const;
export type AbilityKind = (typeof ABILITY_KINDS)[number];
/** The first section of the abilities in the kernel, and of their texts. The others come after them. */
const ABILITY_SECTION = 11;
const ABILITY_TEXTS = 41;
const ABILITY_SIZE = 8;
const ABILITY_POINTS = 4;
/** The fields of the abilities that increase a stat, and the order of the stats. */
const BOOSTED_STAT = 5;
const BOOST = 6;
const STATS = 'hp str vit mag spr spd eva hit luck'.split(' ');

/** The file with the data of a new game: the Guardian Forces and then the characters. */
const NEW_GF_SIZE = 68;
const NEW_GF_LEARNED = 20;
const NEW_CHARACTERS = 0x440;
const NEW_CHARACTER_SIZE = 152;
const NEW_CHARACTER_AFFINITY = 112;
const CHARACTERS = 'squall zell irvine quistis rinoa selphie seifer edea'.split(
  ' ',
);

/** The condition of an ability of a Guardian Force: nothing, a level, or the position of another ability. */
/** Magic, GF, Draw and Item. */
const COMMANDS = [20, 21, 22, 23];
const NO_CONDITION = 1;
const FIRST_POSITION = 101;

export interface GameAbility {
  kind: AbilityKind;
  points: number;
  /** The percentage that a stat gets. */
  boost?: { stat: string; percentage: number };
}
export interface LearnedAbility {
  ability: number;
  level?: number;
  /** The ability that the Guardian Force must learn first. */
  after?: number;
  isKnown?: true;
}
export interface GuardianForce {
  element?: string;
  abilities: LearnedAbility[];
  /** The change for the other Guardian Forces, or for itself, when a character calls it. */
  calls: number[];
}

/** The game stores a high value for a low affinity. */
const LOWEST_AFFINITY = 6000;
const NO_CHANGE = 100;
const changeOf = (byte: number) => (NO_CHANGE - byte) / AFFINITY_UNIT;

export function abilities(kernel: Buffer): GameAbility[] {
  return ABILITY_KINDS.flatMap((kind, index) => {
    const data = sectionOf(kernel, ABILITY_SECTION + index);
    return Array.from(
      { length: Math.floor(data.length / ABILITY_SIZE) },
      (_, i) => {
        const entry = data.subarray(ABILITY_SIZE * i);
        return {
          kind,
          points: entry[ABILITY_POINTS],
          ...(kind === 'stat' && {
            boost: {
              stat: STATS[entry[BOOSTED_STAT]],
              percentage: entry[BOOST],
            },
          }),
        };
      },
    );
  });
}

export function abilityTexts(
  kernel: Buffer,
  namesFile: Buffer,
  decode: Decode,
) {
  const texts = textsOf(kernel, namesFile, decode);
  const all = (field: number) =>
    ABILITY_KINDS.flatMap((_, index) => {
      const section = ABILITY_SECTION + index;
      const count = Math.floor(
        sectionOf(kernel, section).length / ABILITY_SIZE,
      );
      return texts(
        section,
        ABILITY_TEXTS + index,
        ABILITY_SIZE,
        count,
        field,
      ).map((text) => text.replaceAll('\n', ' ').replace(/ +/g, ' ').trim());
    });
  return { abilities: all(0), abilityDescriptions: all(2) };
}

export function guardianForceTexts(
  kernel: Buffer,
  namesFile: Buffer,
  newGame: Buffer,
  decode: Decode,
) {
  const texts = textsOf(kernel, namesFile, decode);
  const attacks = (field: number) =>
    texts(GF_SECTION, GF_TEXTS, GF_SIZE, GF_COUNT, field).map((text) =>
      text.trim(),
    );
  return {
    guardianForces: Array.from({ length: GF_COUNT }, (_, i) =>
      decode(newGame.subarray(NEW_GF_SIZE * i, NEW_GF_SIZE * i + 12)),
    ),
    guardianForceAttacks: attacks(0),
    guardianForceDescriptions: attacks(2),
  };
}

export function guardianForces(
  kernel: Buffer,
  newGame: Buffer,
): GuardianForce[] {
  const data = sectionOf(kernel, GF_SECTION);
  return Array.from({ length: GF_COUNT }, (_, i) => {
    const entry = data.subarray(GF_SIZE * i, GF_SIZE * (i + 1));
    const learned = newGame.subarray(NEW_GF_SIZE * i + NEW_GF_LEARNED);
    const slots = Array.from({ length: GF_SLOTS }, (_, slot) => {
      const at = GF_ABILITIES + 4 * slot;
      return { condition: entry[at], ability: entry[at + 2] };
    });
    const isKnown = (ability: number) =>
      Boolean(learned[ability >> 3] & (1 << (ability & 7)));
    // The list of the kernel does not have the command Draw.
    const others = COMMANDS.filter(
      (id) => isKnown(id) && !slots.some(({ ability }) => ability === id),
    );
    const element = ELEMENTS.find((_, bit) => entry[GF_ELEMENT] & (1 << bit));
    return {
      ...(element && { element }),
      abilities: [
        ...slots,
        ...others.map((ability) => ({ condition: NO_CONDITION, ability })),
      ].map(({ condition, ability }) => ({
        ability,
        ...(condition > NO_CONDITION &&
          condition < FIRST_POSITION && { level: condition }),
        ...(condition >= FIRST_POSITION && {
          after: slots[condition - FIRST_POSITION].ability,
        }),
        ...(isKnown(ability) && { isKnown: true as const }),
      })),
      calls: [...entry.subarray(GF_AFFINITY, GF_AFFINITY + GF_COUNT)].map(
        changeOf,
      ),
    };
  });
}

/** The change of the affinity with each Guardian Force when a character uses a spell. */
export function spellAffinity(kernel: Buffer): Record<string, number[]> {
  const data = sectionOf(kernel, SPELL_SECTION);
  return Object.fromEntries(
    SPELL_KEYS.map((name, index) => {
      const start = SPELL_SIZE * (index + 1) + SPELL_AFFINITY;
      return [name, [...data.subarray(start, start + GF_COUNT)].map(changeOf)];
    }),
  );
}

/** The affinity of each character in a new game. */
export function firstAffinity(newGame: Buffer): Record<string, number[]> {
  return Object.fromEntries(
    CHARACTERS.map((name, index) => {
      const start =
        NEW_CHARACTERS + NEW_CHARACTER_SIZE * index + NEW_CHARACTER_AFFINITY;
      return [
        name,
        Array.from(
          { length: GF_COUNT },
          (_, gf) =>
            (LOWEST_AFFINITY - newGame.readUInt16LE(start + 2 * gf)) /
            AFFINITY_UNIT,
        ),
      ];
    }),
  );
}

const CALL_ITEM = 167;
/** The first two items, with their amounts. */
const CALL_START = '4206000088060000';
const CALL_ENTRY = 4;
const CALL_ITEMS = 3;

/** The item that calls Doomtrain, and the items that the party must have. */
export function doomtrainCall(itemCode: Buffer) {
  const table = findTable(itemCode, CALL_START);
  return {
    item: CALL_ITEM,
    needs: Array.from({ length: CALL_ITEMS }, (_, i) => {
      const [item, amount] = itemCode.subarray(table + CALL_ENTRY * i);
      return { item, amount };
    }),
  };
}
