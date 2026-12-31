// The shops, and the characters and places that give an item. The scripts of the discs prove the entries:
// the tests compare them with the output of extract.mts. Their texts are in the folder texts.
import type { StoryPeriod } from './places.mts';

/** The menu number of the shops that improve weapons. The lower numbers have a stock of items. */
export const FIRST_WEAPON_SHOP = 32;

export interface ShopSource {
  id: string;
  /** The number that the script gives to the menu. */
  shop: number;
  field: number;
  /** Without it, the shop is open while the player can go to its zone. */
  periods?: StoryPeriod[];
}

const JOKER_STORY: StoryPeriod = [498, 3860];

export const SHOPS: ShopSource[] = [
  { id: 'balamb', shop: 1, field: 127 },
  { id: 'balamb-weapons', shop: 32, field: 102 },
  { id: 'dollet', shop: 2, field: 345 },
  { id: 'dollet-weapons', shop: 33, field: 345 },
  { id: 'timber', shop: 3, field: 922 },
  {
    id: 'timber-pets',
    shop: 0,
    field: 919,
  },
  { id: 'timber-weapons', shop: 34, field: 916 },
  { id: 'deling', shop: 4, field: 742 },
  { id: 'deling-weapons', shop: 35, field: 742 },
  {
    id: 'desert-prison',
    shop: 16,
    field: 965,
  },
  {
    id: 'training-center',
    shop: 16,
    field: 217,

    periods: [JOKER_STORY],
  },
  { id: 'fishermans-horizon', shop: 6, field: 615 },
  { id: 'fishermans-horizon-weapons', shop: 37, field: 631 },
  { id: 'winhill', shop: 5, field: 666 },
  {
    id: 'winhill-dream',
    shop: 13,
    field: 665,

    periods: [[618, 630]],
  },
  {
    id: 'esthar-pets',
    shop: 17,
    field: 431,
  },
  {
    id: 'esthar-cloud',
    shop: 8,
    field: 431,
  },
  {
    id: 'esthar-johnny',
    shop: 19,
    field: 431,
  },
  {
    id: 'esthar-books',
    shop: 18,
    field: 431,
  },
  { id: 'esthar-weapons', shop: 39, field: 431 },
  {
    id: 'ragnarok',
    shop: 16,
    field: 841,

    periods: [[4000]],
  },
  {
    id: 'ragnarok-weapons',
    shop: 32,
    field: 841,

    periods: [[4000]],
  },
];

/** Why one source has several items. */
export type Relation =
  /** The player gets all of them. */
  | 'all'
  /** Each time, the result is random. */
  | 'random'
  /** The player gets only one of them. */
  | 'one'
  /** Each part of the story has a different one. */
  | 'story'
  /** Each shop has its own ones, and the player can get all of them. */
  | 'shops';

export interface GiftItem {
  item: number;
  amount?: number;
  /** The game compares it with a random number from 0 to 255. */
  chance?: number;
  /** Only when it is different from the period of the gift. */
  periods?: StoryPeriod[];
  /** The player can get it only one time. Without it, the item is always available. */
  isOnce?: true;
}

export interface GiftSource {
  id: string;
  /** The field that gives the items. A gift of the map of the world has a zone. */
  field?: number;
  zone?: number;
  /** The other fields with the same gift. */
  copies?: number[];
  /** The number of the script with the position. Without it, the script that gives the item. */
  entity?: number;
  /** The position on the picture, if the scripts do not have a fixed one. */
  mark?: [x: number, y: number];
  /** A character with a portrait and without a 3D model in the fields. */
  character?: 'zell' | 'edea';
  /** Nobody gives the item: the player finds it. */
  isFound?: true;
  relation?: Relation;
  items: GiftItem[];
  /** The cards that the same source gives. */
  cards?: {
    card: number;
    chance?: number;
    amount?: number;
    isOnce?: boolean;
  }[];
  periods?: StoryPeriod[];
}

const RIOT: StoryPeriod[] = [[498, 575]];
const cardOnce = (card: number, amount?: number) => ({
  card,
  ...(amount && { amount }),
  isOnce: true,
});
const once = (item: number, amount?: number): GiftItem => ({
  item,
  ...(amount && { amount }),
  isOnce: true,
});
const always = (item: number, amount?: number): GiftItem => ({
  item,
  ...(amount && { amount }),
});
const bone = (id: string, field: number, items: [number, number]) => ({
  id,
  field,

  relation: 'story' as const,
  items: [
    {
      ...once(items[0]),
      periods: [[65, 140] as StoryPeriod, [315, 900] as StoryPeriod],
    },
    { ...once(items[1]), periods: [[900, 3860] as StoryPeriod] },
  ],
});
const forest = (field: number, items: number[]): GiftSource => ({
  id: `chocobo-forest-${field}`,
  field,
  isFound: true,

  ...(items.length > 1 && { relation: 'all' }),
  items: items.map((item) => once(item)),
});

export const GIFTS: GiftSource[] = [
  {
    id: 'cid-gate',
    field: 162,

    items: [once(168)],
    periods: [[205, 216]],
  },
  {
    id: 'cid-office',
    field: 251,

    items: [once(168)],
    periods: [[205, 518]],
  },
  {
    id: 'library-magazine',
    field: 145,
    copies: [147],
    isFound: true,

    items: [once(195)],
  },
  {
    id: 'library-student',
    field: 146,

    relation: 'one',
    items: [once(8), once(16)],
    periods: RIOT,
  },
  {
    id: 'cafeteria-student',
    field: 155,

    items: [once(30)],
    periods: RIOT,
  },
  {
    id: 'hall-student',
    field: 163,

    items: [once(6)],
    periods: RIOT,
  },
  {
    id: 'infirmary',
    field: 179,

    items: [once(9)],
    periods: RIOT,
  },
  {
    id: 'quad-student',
    field: 183,

    items: [once(5)],
    periods: RIOT,
  },
  {
    id: 'training-student',
    field: 214,

    items: [once(16)],
    periods: RIOT,
  },
  {
    id: 'garage-student',
    field: 220,

    items: [once(33)],
    periods: RIOT,
  },
  {
    id: 'training-magazine',
    field: 215,
    isFound: true,

    items: [once(182)],
    periods: [[900, 3860]],
  },
  {
    id: 'dormitory-magazine',
    field: 245,
    copies: [246],
    isFound: true,

    items: [once(179)],
  },
  {
    id: 'junior-classman',
    field: 140,

    items: [once(35)],
    periods: [[858, 870]],
  },
  {
    id: 'balamb-hotel',
    field: 108,
    isFound: true,

    items: [once(186)],
  },
  {
    id: 'zell-room',
    field: 116,
    character: 'zell',
    mark: [309, 152],
    isFound: true,

    items: [once(174)],
  },
  {
    id: 'balamb-cars',
    field: 106,

    items: [always(162)],
    periods: [[135, 3860]],
  },
  {
    id: 'dollet-cars',
    field: 317,

    items: [always(162)],
  },
  {
    id: 'deling-cars',
    field: 750,

    items: [always(162)],
    periods: [[350, 3860]],
  },
  {
    id: 'esthar-cars',
    field: 422,
    isFound: true,

    items: [always(162)],
  },
  {
    id: 'train-magazine',
    field: 264,
    character: 'zell',

    items: [once(189)],
  },
  bone('dollet-dog-square', 331, [1, 5]),
  bone('dollet-dog-street', 341, [12, 9]),
  bone('dollet-dog-alley', 343, [7, 6]),
  {
    id: 'garden-first-cards',
    field: 137,
    entity: 18,

    relation: 'all',
    items: [],
    cards: [0, 1, 3, 5, 6, 7, 9].map((card) => cardOnce(card)),
  },
  {
    id: 'dollet-pub-owner',
    field: 337,
    entity: 8,

    relation: 'all',
    items: [],
    cards: [
      cardOnce(0, 5),
      cardOnce(3, 4),
      cardOnce(12, 3),
      cardOnce(17, 2),
      cardOnce(30, 1),
    ],
  },
  {
    id: 'timber-pub-traveler',
    field: 912,
    entity: 14,

    relation: 'one',
    items: [],
    cards: [cardOnce(22), cardOnce(31), cardOnce(1)],
    periods: [[270, 285]],
  },
  {
    id: 'timber-robbery',
    field: 922,
    entity: 25,
    isFound: true,

    items: [],
    cards: [cardOnce(12)],
    periods: [[235, 285]],
  },
  {
    id: 'tomb-minotaur',
    field: 791,
    entity: 0,
    isFound: true,

    items: [],
    cards: [cardOnce(87)],
  },
  {
    id: 'dollet-pub',
    field: 337,
    isFound: true,

    relation: 'random',
    items: [
      { item: 1, chance: 16 },
      { item: 7, chance: 16 },
      { item: 12, chance: 16 },
      { item: 11, chance: 16 },
      { ...once(196), chance: 8 },
    ],
    cards: [{ card: 0, chance: 8 }],
  },
  {
    id: 'timber-forest-fox',
    field: 910,
    entity: 8,
    mark: [251, 160],

    relation: 'all',
    items: [once(1), once(7), once(12), once(11), once(16)],
    periods: [[285, 290]],
  },
  {
    id: 'timber-nervous-boy',
    field: 917,

    items: [always(1)],
    periods: [[235, 285]],
  },
  {
    id: 'timber-journalist',
    field: 920,
    mark: [426, 294],

    items: [once(166)],
    periods: [[575, 3860]],
  },
  {
    id: 'forest-owls',
    field: 895,
    isFound: true,

    items: [once(190)],
  },
  {
    id: 'timber-maniacs',
    field: 908,
    isFound: true,

    items: [once(163)],
  },
  {
    id: 'galbadia-garden',
    field: 713,
    isFound: true,
    mark: [213, 215],

    items: [once(101, 20)],
    periods: [[345, 348]],
  },
  {
    id: 'deling-sewer',
    field: 764,
    isFound: true,

    items: [once(180)],
  },
  {
    id: 'prison-mumba-cottage',
    field: 813,
    entity: 11,

    items: [once(35)],
  },
  {
    id: 'prison-mumba-rename',
    field: 813,
    entity: 12,

    items: [once(40)],
  },
  {
    id: 'prison-boxes',
    field: 965,
    entity: 10,
    isFound: true,

    relation: 'all',
    items: [once(34), once(33), once(166), once(170)],
  },
  {
    id: 'prison-magazine',
    field: 965,
    entity: 11,
    isFound: true,

    items: [once(184)],
  },
  {
    id: 'prison-player-200',
    field: 965,
    entity: 15,

    relation: 'random',
    items: [
      { ...once(169), chance: 8 },
      { item: 1, chance: 129 },
      { item: 13, chance: 64 },
      { item: 16, chance: 32 },
      { item: 4, chance: 16 },
      { item: 26, chance: 8 },
      { item: 6, chance: 4 },
      { item: 54, chance: 3 },
    ],
  },
  {
    id: 'prison-player-500',
    field: 965,
    entity: 16,

    relation: 'random',
    items: [
      { ...once(175), chance: 8 },
      { item: 1, chance: 129 },
      { item: 13, chance: 64 },
      { item: 16, chance: 32 },
      { item: 30, chance: 16 },
      { item: 27, chance: 8 },
      { item: 8, chance: 4 },
      { item: 31, chance: 3 },
    ],
  },
  {
    id: 'desert-car',
    field: 642,
    isFound: true,

    items: [once(162)],
  },
  {
    id: 'master-fisherman-factory',
    field: 613,

    items: [once(197)],
    periods: [[640, 655]],
  },
  {
    id: 'master-fisherman-hotel',
    field: 631,
    entity: 12,

    items: [once(10)],
    periods: [[655, 659]],
  },
  {
    id: 'workshop',
    field: 617,
    entity: 11,

    relation: 'story',
    items: [
      { ...once(8), periods: [[655, 659]] },
      { ...once(7), periods: [[659, 720]] },
    ],
  },
  {
    id: 'workshop-officer',
    field: 617,
    entity: 14,

    relation: 'all',
    items: [once(106, 5), once(107, 5), once(108, 5)],
    periods: [[659, 720]],
  },
  {
    id: 'winhill-mansion',
    field: 664,

    items: [once(26)],
  },
  {
    id: 'winhill-chocobo-greens',
    field: 668,
    entity: 16,
    isFound: true,

    items: [once(30)],
  },
  {
    id: 'winhill-chocobo-pinion',
    field: 668,
    entity: 17,
    isFound: true,

    items: [once(31)],
  },
  {
    id: 'trabia-garden',
    field: 886,
    isFound: true,

    items: [once(183)],
  },
  {
    id: 'shumi-statue',
    field: 935,
    entity: 0,
    isFound: true,

    items: [once(31)],
  },
  {
    id: 'shumi-elder',
    field: 935,
    entity: 14,

    items: [once(53)],
  },
  {
    id: 'edea',
    field: 499,
    character: 'edea',

    items: [always(164)],
    periods: [[1350, 1450]],
  },
  {
    id: 'zone',
    field: 851,
    entity: 7,

    relation: 'all',
    items: [once(40)],
    cards: [cardOnce(83)],
  },
  forest(287, [24]),
  forest(288, [27]),
  forest(289, [22, 26]),
  forest(291, [28, 26, 29]),
  forest(292, [23, 28]),
  forest(293, [28, 27, 29]),
  {
    id: 'chocoboy',
    field: 287,
    entity: 14,
    copies: [288, 289, 291, 292, 293],

    items: [always(30)],
  },
  {
    id: 'chocobo-sanctuary',
    field: 290,
    entity: 9,

    items: [],
    cards: [cardOnce(81)],
  },
  {
    id: 'chocobo-sanctuary-greens',
    field: 290,

    items: [always(30)],
  },
  {
    id: 'esthar-soldier',
    field: 408,

    items: [once(187)],
  },
  {
    id: 'esthar-shops',
    field: 431,
    copies: [432],
    isFound: true,

    relation: 'shops',
    items: [
      { ...always(3), chance: 55 },
      { ...once(5), chance: 55 },
      { ...once(6), chance: 55 },
      { ...once(8), chance: 55 },
      { ...once(54), chance: 13 },
    ],
  },
  {
    id: 'odine-laboratory',
    field: 470,
    isFound: true,

    items: [once(177)],
  },
  {
    id: 'presidential-palace',
    field: 533,
    isFound: true,
    mark: [129, 142],

    items: [once(198)],
  },
  {
    id: 'tears-point',
    field: 481,
    copies: [482, 483],
    isFound: true,

    items: [once(167)],
  },
  ...(
    [
      ['excavation-pinion', 382, 383, 15, 31],
      ['excavation-generator', 382, 383, 16, 140],
      ['excavation-scroll', 391, 392, 12, 47],
      ['excavation-ring', 396, 397, 12, 176],
    ] as const
  ).map(
    ([id, field, copy, entity, item]): GiftSource => ({
      id,
      field,
      copies: [copy],
      entity,
      isFound: true,

      items: [once(item)],
      periods: [[3800]],
    }),
  ),
  {
    id: 'excavation-magazine',
    field: 394,
    copies: [395],
    isFound: true,

    items: [once(188)],
    periods: [[3800]],
  },
  {
    id: 'castle-moat',
    field: 591,
    isFound: true,

    items: [once(54)],
  },
  {
    id: 'mordred-plains',
    zone: 38,
    isFound: true,

    items: [once(99)],
  },
  {
    id: 'minde-island',
    zone: 49,
    isFound: true,

    items: [once(48)],
  },
];

/** The scripts give these items, but no part of the story has them. */
export const NOT_USED: { field: number; item: number; why: string }[] = [
  {
    field: 851,
    item: 163,
    why: 'the script takes it from the player',
  },
];
