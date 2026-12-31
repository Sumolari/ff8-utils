// Decode the tables of names, refinements, shops, draw points, enemies and encounters.
import type { SpellName } from '../../src/models/spell.ts';
import {
  type FileEntry,
  fileEntry,
  findFileTables,
  findTable,
} from './disc.mts';
import {
  type EnemyScript,
  enteredSlots,
  findTargetable,
  type Targetable,
} from './enemy-scripts.mts';
import { type Decode, decode as decodeWestern } from './text.mts';

export const ROOT_FILE = {
  placeTexts: 4,
  menuCode: 9,
  itemCode: 11,
  menuData: 21,
  newGame: 22,
  cardGame: 23,
  battleCode: 25,
  kernel: 128,
  names: 131,
};
const SPELL_COUNT = 57;
/** The first bytes of some tables. The texts before them have a different size in each language. */
const USE_START = '000a0000000003040000030800000314';
const CARD_VALUES_START = '01010504001500000501030100120000';
const CARD_SEARCH_START = '01010101010101010101020202010101';
const DRAW_POINT_START = '5544999b0dccc7d5c1e9e6725506e3d8';
const WEAPON_START = '0000000a6d0676020000000002000014';
export const WEAPON_COUNT = 28;
const TEACHING_KIND = 17;
const AFFINITY_KIND = 16;
const ALL_GUARDIAN_FORCES = 255;
/** The menu shows the affinity in units of 5. */
export const AFFINITY_UNIT = 5;
const WEAPON_SIZE = 12;
const WEAPON_ITEMS = 4;
const BATTLE_ITEM_COUNT = 33;
const OTHER_ITEM_COUNT = 166;
const ITEM_COUNT = BATTLE_ITEM_COUNT + OTHER_ITEM_COUNT;
const ENEMY_ATTACK_COUNT = 384;
const ENEMY_ATTACK_SECTION = 3;
const ENEMY_ATTACK_SIZE = 20;
const ENEMY_ATTACK_TYPE_OFFSET = 6;
export const CARD_COUNT = 110;
const CARD_VALUES_SIZE = 8;
const CARD_PROFILE_COUNT = 8;
const CARD_SEARCH_DEPTHS = 9;
/** The game stores a weight of 1 as this number. */
const CARD_WEIGHT_UNIT = 4096;
const CARD_WEIGHTS = [
  'tile',
  'cardPower',
  'randomness',
  'ownTurn',
  'hand',
] as const;
const DRAW_POINT_COUNT = 256;
/** The distance from the draw points to the names of the cards is not exactly the same in each language. */
const CARD_TEXT_DISTANCE = 34_700;
const PLACE_COUNT = 251;
const SHOP_COUNT = 20;
const SHOP_SLOTS = 16;
const SHOP_START = Buffer.from('24ff25ff27ff22ff37ff38ff39ff3aff', 'hex');
export const FIRST_MONSTER_FILE = 167;
export const MONSTER_COUNT = 144;
const MONSTER_INFO_SIZE = 380;
const ENCOUNTER_SIZE = 128;
const ENCOUNTER_SLOTS = 8;
/** The empty slots of a battle contain this enemy. */
const DUMMY_ENEMY = 0;
const NO_CARD = 255;
const ABILITY_COUNT = 16;
const ABILITY_TYPES = new Map<number, Ability['type']>([
  [2, 'spell'],
  [4, 'item'],
  [8, 'attack'],
  [236, 'attack'],
]);

/** The order of the enemy data. */
const ENEMY_STATUSES =
  'death poison petrify darkness silence berserk zombie sleep haste slow stop regen reflect doom slowPetrify float confuse drain eject'.split(
    ' ',
  );

/** The order of the game. The other spells cannot be junctioned. */
export const SPELL_KEYS =
  'fire fira firaga blizzard blizzara blizzaga thunder tundara thundaga water aero bio demi holy flare meteor quake tornado ultima apocalypse cure cura curaga life full regen esuna dispel protect shell reflect aura double triple haste slow stop blind confuse sleep silence break death drain pain berserk float zombie meltdown scan'.split(
    ' ',
  ) as SpellName[];
const STATS = 'hp str vit mag spr spd eva hit luck'.split(' ');
const ENEMY_STATS = STATS.slice(0, 7);
const ELEMENTS = 'fire ice thunder earth poison wind water holy'.split(' ');
const STATUSES =
  'death poison petrify darkness silence berserk zombie sleep slow stop curse confuse drain'.split(
    ' ',
  );
export const LEVELS = ['low', 'medium', 'high'] as const;

type Level = (typeof LEVELS)[number];
export type ItemEntry = [item: number, amount: number];
type Source = 'item' | 'spell' | 'card';
export interface Refinement {
  ability: string;
  from: { type: Source; id: number; amount: number };
  to: { type: 'item' | 'spell'; id: number; amount: number };
}
export interface ShopEntry {
  item: number;
  familiarOnly: boolean;
}
export interface ItemUse {
  /** The number of the icon and of the group in the menu of the game. */
  kind: number;
  inMenu: boolean;
  /** The ability that it teaches to a Guardian Force. */
  teaches?: number;
  /** The affinity that it gives with a Guardian Force, or with all of them. */
  affinity?: { guardianForce: number | null; change: number };
}
export interface Weapon {
  price: number;
  items: ItemEntry[];
}
export interface DrawPoint {
  spell: number;
  refills: boolean;
  highYield: boolean;
}
export interface Ability {
  type: 'spell' | 'item' | 'attack';
  id: number;
}
export interface EnemyAttack {
  kind: 'physical' | 'magic' | 'cure' | 'fixed' | 'other';
  power: number;
}
export interface Monster {
  name: string;
  stats: Record<string, number[]>;
  mediumLevel: number;
  highLevel: number;
  cards: Record<'drop' | 'card' | 'rareCard', number | null>;
  draw: Record<Level, number[]>;
  mug: Record<Level, ItemEntry[]>;
  drop: Record<Level, ItemEntry[]>;
  mugRate: number;
  dropRate: number;
  /** The damage of each element, in percent. Below 0, the enemy absorbs it. */
  elements: Record<string, number>;
  /** The resistance to each status, in percent. From 100, the enemy is immune. */
  statuses: Record<string, number>;
  /** The operation "use" of the scripts refers to the position in this list. */
  abilities: Record<Level, (Ability | null)[]>;
}
export interface Encounter {
  stage: number;
  flags: number;
  enemies: {
    slot: number;
    enemy: number;
    level: number;
    joinsLater: boolean;
    targetable: Targetable;
  }[];
}

/** Each group is the entries of one refinement ability. The start is the first two entries, without the positions of their texts. */
const REFINEMENTS: {
  start: string[];
  from: Source;
  to: 'item' | 'spell';
  groups: [ability: string, entries: number][];
}[] = [
  {
    start: ['140001800108', '140001920109'],
    from: 'item',
    to: 'spell',
    groups: [
      ['T Mag-RF', 7],
      ['I Mag-RF', 7],
      ['F Mag-RF', 10],
      ['L Mag-RF', 21],
      ['Time Mag-RF', 14],
      ['ST Mag-RF', 17],
      ['Supt Mag-RF', 20],
      ['Forbid Mag-RF', 6],
    ],
  },
  {
    start: ['010001210406', '010001230206'],
    from: 'item',
    to: 'item',
    groups: [
      ['Recov Med-RF', 9],
      ['ST Med-RF', 12],
      ['Ammo-RF', 16],
      ['Forbid Med-RF', 20],
      ['GFRecov Med-RF', 12],
      ['GFAbl Med-RF', 42],
      ['Tool-RF', 32],
    ],
  },
  {
    start: ['010001010502', '010001070508'],
    from: 'spell',
    to: 'spell',
    groups: [
      ['Mid Mag-RF', 4],
      ['High Mag-RF', 6],
    ],
  },
  {
    start: ['010001010302', '010001020303'],
    from: 'item',
    to: 'item',
    groups: [['Med LV Up', 12]],
  },
  {
    start: ['050001000176', '01000101016d'],
    from: 'card',
    to: 'item',
    groups: [['Card Mod', 110]],
  },
];

const EMPTY_TEXT = 0xffff;

/** Return a reader of the texts of the kernel: a data section has the position of each text in a text section. */
export const sectionOf = (kernel: Buffer, section: number) =>
  kernel.subarray(
    kernel.readUInt32LE(4 + 4 * section),
    section + 1 < kernel.readUInt32LE(0)
      ? kernel.readUInt32LE(8 + 4 * section)
      : kernel.length,
  );

function kernelTexts(kernel: Buffer, decode: Decode, words: string[] = []) {
  const section = (i: number) => sectionOf(kernel, i);
  return (
    data: number,
    texts: number,
    size: number,
    amount: number,
    field = 0,
  ) =>
    Array.from({ length: amount }, (_, i) => {
      const at = section(data).readUInt16LE(size * i + field);
      return at === EMPTY_TEXT ? '' : decode(section(texts), at, words);
    });
}

export const textsOf = (kernel: Buffer, namesFile: Buffer, decode: Decode) =>
  kernelTexts(kernel, decode, nameWords(namesFile, decode));

/** Return the descriptions of the items, and the names of the weapons. */
export function itemTexts(kernel: Buffer, namesFile: Buffer, decode: Decode) {
  const texts = textsOf(kernel, namesFile, decode);
  const oneLine = (text: string) => text.replaceAll('\n', ' ');
  return {
    itemDescriptions: [
      ...texts(7, 38, 24, BATTLE_ITEM_COUNT, 2),
      ...texts(8, 39, 4, OTHER_ITEM_COUNT, 2),
    ].map(oneLine),
    weapons: texts(4, 35, 12, WEAPON_COUNT),
  };
}

export function kernelNames(kernel: Buffer, decode = decodeWestern) {
  const names = kernelTexts(kernel, decode);
  return {
    spells: names(1, 32, 60, SPELL_COUNT),
    items: [
      ...names(7, 38, 24, BATTLE_ITEM_COUNT),
      ...names(8, 39, 4, OTHER_ITEM_COUNT),
    ],
    enemyAttacks: names(
      ENEMY_ATTACK_SECTION,
      34,
      ENEMY_ATTACK_SIZE,
      ENEMY_ATTACK_COUNT,
    ),
  };
}

/** The types of attack of the kernel. Type 0 is only an animation or a special effect. */
const ATTACK_KINDS: Record<number, EnemyAttack['kind']> = {
  1: 'physical',
  2: 'magic',
  3: 'cure',
  7: 'physical',
  8: 'magic',
  22: 'magic',
  26: 'other',
  27: 'fixed',
  28: 'fixed',
  34: 'fixed',
  36: 'physical',
};

export function enemyAttacks(kernel: Buffer): EnemyAttack[] {
  const start = kernel.readUInt32LE(4 + 4 * ENEMY_ATTACK_SECTION);
  return Array.from({ length: ENEMY_ATTACK_COUNT }, (_, i) => {
    const [type, power] = kernel.subarray(
      start + ENEMY_ATTACK_SIZE * i + ENEMY_ATTACK_TYPE_OFFSET,
    );
    const kind = type ? ATTACK_KINDS[type] : 'other';
    if (!kind) throw new Error(`Unknown type ${type} of the attack ${i}`);
    return { kind, power };
  });
}

/** Return the junction values of 100 spells as the game stores them (HP is divided by 100). */
export function junctions(kernel: Buffer) {
  const start = kernel.readUInt32LE(8);
  const flags = (names: string[], mask: number, value: number) =>
    Object.fromEntries(
      names.filter((_, bit) => (mask >> bit) & 1).map((name) => [name, value]),
    );
  return Object.fromEntries(
    SPELL_KEYS.map((key, i) => {
      const entry = kernel.subarray(start + 60 * (i + 1));
      return [
        key,
        {
          ...Object.fromEntries(
            STATS.map((stat, j) => [stat, entry[0x17 + j]]),
          ),
          elemAtk: flags(ELEMENTS, entry[0x20], entry[0x21]),
          elemDef: flags(ELEMENTS, entry[0x22], entry[0x23]),
          stAtk: flags(STATUSES, entry.readUInt16LE(0x26), entry[0x24]),
          stDef: flags(STATUSES, entry.readUInt16LE(0x28), entry[0x25]),
        },
      ];
    }),
  );
}

export function cardNames(
  executable: Buffer,
  decode = decodeWestern,
): string[] {
  const near = findTable(executable, DRAW_POINT_START) + CARD_TEXT_DISTANCE;
  return textList(executable, near, CARD_COUNT).map((text) => decode(text));
}

/** A list of texts starts with their number and the position of each one. Find the first list after a position. */
function textList(data: Buffer, after: number, count: number): Buffer[] {
  const first = 2 + 2 * count;
  for (let start = after; start < data.length - first; start++) {
    if (data.readUInt16LE(start) !== count) continue;
    const text = data.readUInt16LE(start + 2);
    if (text < first || text > first + 4) continue;
    return Array.from({ length: count }, (_, i) =>
      data.subarray(start + data.readUInt16LE(start + 2 + 2 * i)),
    );
  }
  throw new Error(`There is no list of ${count} texts after ${after}`);
}

/** Return the numbers of the four sides of each card, and its element. */
export function cardValues(cardGame: Buffer) {
  const first = findTable(cardGame, CARD_VALUES_START);
  return Array.from({ length: CARD_COUNT }, (_, card) => {
    const start = first + card * CARD_VALUES_SIZE;
    const [top, bottom, left, right, element, power] = cardGame.subarray(start);
    return {
      top,
      left,
      right,
      bottom,
      power,
      ...(element && { element: ELEMENTS[Math.log2(element)] }),
    };
  });
}

/** Return the profiles that the computer uses to play cards. */
export function cardAi(cardGame: Buffer) {
  const searchStart = findTable(cardGame, CARD_SEARCH_START);
  const strategyStart = searchStart + CARD_PROFILE_COUNT * CARD_SEARCH_DEPTHS;
  const search = Array.from({ length: CARD_PROFILE_COUNT }, (_, profile) => {
    const offset = searchStart + profile * CARD_SEARCH_DEPTHS;
    return [...cardGame.subarray(offset, offset + CARD_SEARCH_DEPTHS)];
  });
  const strategy = Array.from({ length: CARD_PROFILE_COUNT }, (_, profile) => {
    const row = strategyStart + profile * CARD_WEIGHTS.length * 4;
    return Object.fromEntries(
      CARD_WEIGHTS.map((weight, i) => [
        weight,
        cardGame.readInt32LE(row + 4 * i) / CARD_WEIGHT_UNIT,
      ]),
    );
  });
  return { search, strategy };
}

/** The names of characters and places that the texts refer to by number. */
export const nameWords = (namesFile: Buffer, decode = decodeWestern) =>
  Array.from({ length: namesFile.readUInt16LE(0) }, (_, i) =>
    decode(namesFile, namesFile.readUInt16LE(2 + 2 * i)),
  );

/** The texts of places contain references to the names file, for example "Balamb". */
export function placeNames(
  texts: Buffer,
  namesFile: Buffer,
  decode: Decode,
): string[] {
  const names = nameWords(namesFile, decode);
  return textList(texts, findTable(texts, USE_START), PLACE_COUNT).map((text) =>
    decode(text, 0, names).replaceAll('\n', ' '),
  );
}

const REFINEMENT_SIZE = 8;

function findRefinements(menu: Buffer, start: string[]): number {
  const entries = start.map((entry) => Buffer.from(entry, 'hex'));
  for (let at = menu.indexOf(entries[0]); at >= 0; ) {
    const next = at + REFINEMENT_SIZE;
    if (menu.subarray(next, next + entries[1].length).equals(entries[1]))
      return at - 2;
    at = menu.indexOf(entries[0], at + 1);
  }
  throw new Error('The menu file has no refinements');
}

export function refinements(menu: Buffer): Refinement[] {
  return REFINEMENTS.flatMap(({ start, from, to, groups }) => {
    let offset = findRefinements(menu, start);
    return groups.flatMap(([ability, entries]) =>
      Array.from({ length: entries }, (): Refinement => {
        const [received, , , ingredient, required, result] = menu.subarray(
          offset + 2,
        );
        offset += REFINEMENT_SIZE;
        return {
          ability,
          from: { type: from, id: ingredient, amount: required },
          to: { type: to, id: result, amount: received },
        };
      }),
    );
  });
}

export function shops(code: Buffer) {
  const start = code.indexOf(SHOP_START);
  const stock = Array.from({ length: SHOP_COUNT }, (_, shop) =>
    Array.from({ length: SHOP_SLOTS }, (_, slot): ShopEntry => {
      const offset = start + (shop * SHOP_SLOTS + slot) * 2;
      return { item: code[offset], familiarOnly: code[offset + 1] === 0 };
    }).filter(({ item }) => item),
  );
  const prices = start + SHOP_COUNT * SHOP_SLOTS * 2;
  const price = (id: number) => ({
    id,
    price: 10 * code.readUInt16LE(prices + 4 * id),
    sellRate: code.readUInt16LE(prices + 4 * id + 2),
  });
  return { stock, price };
}

/** Return the kind of each item, and if the player can use it in the menu. */
export function itemUses(menu: Buffer): ItemUse[] {
  const start = findTable(menu, USE_START);
  return Array.from({ length: ITEM_COUNT }, (_, id) => {
    const [, kind, flags, value, amount] = menu.subarray(start + 4 * id);
    return {
      kind,
      inMenu: flags !== 0,
      ...(kind === TEACHING_KIND && { teaches: value }),
      ...(kind === AFFINITY_KIND && {
        affinity: {
          guardianForce: value === ALL_GUARDIAN_FORCES ? null : value,
          change: amount / AFFINITY_UNIT,
        },
      }),
    };
  });
}

/** Return the price and the items for the improvement of each weapon. */
export function weapons(code: Buffer): Weapon[] {
  const start = findTable(code, WEAPON_START);
  return Array.from({ length: WEAPON_COUNT }, (_, i) => {
    const entry = code.subarray(start + WEAPON_SIZE * i);
    return {
      price: 10 * entry[3],
      items: Array.from(
        { length: WEAPON_ITEMS },
        (_, slot): ItemEntry => [entry[4 + 2 * slot], entry[5 + 2 * slot]],
      ).filter(([, amount]) => amount),
    };
  });
}

export function drawPoints(executable: Buffer): Map<number, DrawPoint> {
  const start = findTable(executable, DRAW_POINT_START);
  const table = executable.subarray(start, start + DRAW_POINT_COUNT);
  return new Map(
    Array.from(table, (byte, i) => [
      i + 1,
      {
        spell: byte & 63,
        refills: Boolean(byte & 64),
        highYield: Boolean(byte & 128),
      },
    ]),
  );
}

export function battleFiles(code: Buffer): FileEntry[] {
  const tables = findFileTables(code, 100);
  const count = tables.reduce((sum, { files }) => sum + files.length, 0);
  return Array.from({ length: count }, (_, i) =>
    fileEntry(code, tables[0].offset + 8 * i),
  );
}

function byLevel<T>(read: (index: number) => T): Record<Level, T> {
  return { low: read(0), medium: read(1), high: read(2) };
}

function abilities(info: Buffer, start: number): (Ability | null)[] {
  const list = Array.from({ length: ABILITY_COUNT }, (_, i) => {
    const type = ABILITY_TYPES.get(info[start + 4 * i]);
    return type ? { type, id: info.readUInt16LE(start + 4 * i + 2) } : null;
  });
  return list.slice(0, list.findLastIndex(Boolean) + 1);
}

export function monster(data: Buffer, decode = decodeWestern): Monster | null {
  const count = data.readUInt32LE(0);
  // A complete enemy has 11 sections. The last form of the last enemy has only 2.
  const section = count === 11 ? 6 : 0;
  const info = data.subarray(
    data.readUInt32LE(4 + 4 * section),
    data.readUInt32LE(8 + 4 * section),
  );
  if (info.length < MONSTER_INFO_SIZE) {
    return null;
  }
  const pairs = (offset: number) =>
    byLevel((level) =>
      Array.from({ length: 4 }, (_, i): ItemEntry => {
        const start = offset + 8 * level + 2 * i;
        return [info[start], info[start + 1]];
      }).filter(([id]) => id),
    );
  const draw = pairs(0x104);
  const card = (offset: number) =>
    info[offset] === NO_CARD ? null : info[offset];
  return {
    name: decode(info.subarray(0, 24)),
    stats: Object.fromEntries(
      ENEMY_STATS.map((stat, i) => [
        stat,
        [...info.subarray(24 + 4 * i, 28 + 4 * i)],
      ]),
    ),
    mediumLevel: info[0xf4],
    highLevel: info[0xf5],
    cards: { drop: card(0xf8), card: card(0xf9), rareCard: card(0xfa) },
    draw: byLevel((level) => draw[LEVELS[level]].map(([spell]) => spell)),
    mug: pairs(0x11c),
    drop: pairs(0x134),
    mugRate: info[0x14c],
    dropRate: info[0x14d],
    elements: Object.fromEntries(
      ELEMENTS.map((element, i) => [element, 900 - 10 * info[0x160 + i]]),
    ),
    statuses: Object.fromEntries(
      ENEMY_STATUSES.map((status, i) => [status, info[0x168 + i] - 100]),
    ),
    abilities: byLevel((level) => abilities(info, 0x34 + 64 * level)),
  };
}

export function encounters(
  data: Buffer,
  scripts: Map<number, EnemyScript>,
): Encounter[] {
  return Array.from({ length: data.length / ENCOUNTER_SIZE }, (_, number) => {
    const record = data.subarray(number * ENCOUNTER_SIZE);
    const [hidden, unloaded, untargetable, enabled] = record.subarray(4, 8);
    const all = Array.from({ length: ENCOUNTER_SLOTS }, (_, slot) => ({
      slot,
      bit: 128 >> slot,
      enemy: record[56 + slot] - 16,
      level: record[120 + slot],
    }));
    const active = all.filter(({ bit }) => (hidden | unloaded | enabled) & bit);
    const entered = enteredSlots(
      active.flatMap(({ enemy }) => scripts.get(enemy) ?? []),
    );
    const slots = all.filter(
      (item) =>
        active.includes(item) ||
        (entered.has(item.slot) && item.enemy !== DUMMY_ENEMY),
    );
    const targetable = findTargetable(
      slots.map(({ slot, bit, enemy }) => ({
        slot,
        enabled: Boolean(enabled & bit),
        visible: !(hidden & bit),
        loaded: !(unloaded & bit),
        targetable: !(untargetable & bit),
        script: scripts.get(enemy),
      })),
    );
    return {
      stage: record[0],
      flags: record[1],
      enemies: slots.map(({ slot, bit, enemy, level }, i) => ({
        slot,
        enemy,
        level,
        joinsLater: !(enabled & bit),
        targetable: targetable[i],
      })),
    };
  });
}
