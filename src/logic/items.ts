import giftsJson from '@/data/gifts.json';
import itemsJson from '@/data/items.json';
import type { SpellName } from '@/models/spell';
import { PLAYERS } from './card-players';
import { DRAW_POINTS, type Position } from './draw-points';
import { ofEdition, perEdition } from './edition';
import {
  ALL_ENEMIES,
  ENEMIES,
  type EnemyName,
  firstStory,
  isPresent,
  storyPeriods,
} from './enemies';
import { HIGHEST_LEVEL } from './levels';
import { SHOPS, shopsOfItem, stateOfShop, stockOf } from './shops';
import {
  type Character,
  discOf,
  isCharacterLater,
  joinedPeriods,
  LAST_POINT,
  nextPoint,
  type Period,
  stateAt,
} from './story';
import { ZONES } from './zones';

const data = ofEdition('items', itemsJson);

const giftData = ofEdition('gifts', giftsJson);

/** The order of the groups in the list. */
export const ITEM_KINDS = [
  'recovery',
  'battle',
  'gf',
  'gfAbility',
  'ammo',
  'material',
  'blueMagic',
  'compatibility',
  'attribute',
  'magazine',
  'special',
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export interface Item {
  id: number;
  kind: ItemKind;
  price: number;
  sellPrice: number;
  inMenu?: boolean;
}

export const ITEMS = data.items as Item[];
const BY_ID = new Map(ITEMS.map((item) => [item.id, item]));
export const isItem = (id: number) => BY_ID.has(id);
export const itemOf = (id: number) => BY_ID.get(id) as Item;

export type RefinedThing = { amount: number } & (
  | { type: 'item' | 'card'; id: number }
  | { type: 'spell'; id: SpellName }
);
export interface Refinement {
  /** The number of the ability. */
  ability: number;
  from: RefinedThing;
  to: RefinedThing;
}
export const REFINEMENTS = data.refinements as Refinement[];
const isThing = (thing: RefinedThing, id: number) =>
  thing.type === 'item' && thing.id === id;
export const refinedFrom = (item: number) =>
  REFINEMENTS.filter(({ to }) => isThing(to, item));
export const refinedInto = (item: number) =>
  REFINEMENTS.filter(({ from }) => isThing(from, item));

export const refinedFromCard = (card: number) =>
  REFINEMENTS.filter(({ from }) => from.type === 'card' && from.id === card);

export interface Weapon {
  /** The place in the names of the weapons and in their picture. */
  index: number;
  character: Character;
  price: number;
  items: { item: number; amount: number }[];
}
export const WEAPONS = (data.weapons as Omit<Weapon, 'index'>[]).map(
  (weapon, index): Weapon => ({ ...weapon, index }),
);
export const isWeapon = (index: number) => Boolean(WEAPONS[index]);
export const weaponsWith = (id: number) =>
  WEAPONS.filter(({ items }) => items.some(({ item }) => item === id));

export type GiftRelation = 'all' | 'random' | 'one' | 'story' | 'shops';
export interface GiftItem {
  item: number;
  amount: number;
  /** From 0 to 255. */
  chance?: number;
  isOnce?: boolean;
  periods?: Period[];
}
export interface Gift {
  id: string;
  zone: number;
  /** A gift on the map of the world has no picture. */
  scene?: string;
  mark?: Position;
  /** The 3D model of the character that gives the item. */
  model?: string;
  /** A character with a portrait. */
  character?: Character;
  /** Why it has several items. */
  relation?: GiftRelation;
  periods: Period[];
  items: GiftItem[];
  cards?: {
    card: number;
    amount?: number;
    chance?: number;
    isOnce?: boolean;
  }[];
}
export const GIFTS = giftData.gifts as unknown as Gift[];
export const GIVER_MODELS: string[] = giftData.models;
/** The source of an item or of a card. */
export interface GiftSource {
  gift: Gift;
  entry: { amount?: number; chance?: number; isOnce?: boolean };
  periods: Period[];
}
export const giftsOf = (id: number) =>
  GIFTS.flatMap((gift) => {
    const entry = gift.items.find(({ item }) => item === id);
    return entry
      ? [{ gift, entry, periods: entry.periods ?? gift.periods }]
      : [];
  });

/** The kernel has the effect in battle of the items up to this one. */
const LAST_BATTLE_ITEM = 32;
export type PlaceOfUse = 'menu' | 'battle' | 'weapons' | 'refinement';
export const placesOfUse = ({ id, inMenu, kind }: Item): PlaceOfUse[] => {
  const places: [PlaceOfUse, boolean | undefined][] = [
    ['menu', inMenu],
    ['battle', id <= LAST_BATTLE_ITEM || kind === 'ammo'],
    ['weapons', weaponsWith(id).length > 0],
    ['refinement', refinedInto(id).length > 0],
  ];
  return places.flatMap(([place, isUsed]) => (isUsed ? [place] : []));
};

const HIGHEST_CHANCE = 256;
/** In percent. A small one is not zero. */
export const percentOf = (chance: number) =>
  Math.max(1, Math.round((chance / HIGHEST_CHANCE) * 100));
/** The chance to find nothing, if all the results have a chance and exclude each other. */
export const chanceOfNothing = ({ items, cards = [], relation }: Gift) => {
  if (relation !== 'random') return 0;
  const chances = [...items, ...cards].map(({ chance }) => chance);
  if (chances.some((chance) => chance === undefined)) return 0;
  const sum = chances.reduce<number>((a, b) => a + (b as number), 0);
  return Math.max(0, HIGHEST_CHANCE - sum);
};

export interface EnemySource {
  enemy: EnemyName;
  smallest: number;
  largest: number;
  /** Only if the enemy does not have the item at all the levels. */
  levels?: { from: number; to: number };
  discs: [first: string, last: string];
}

const discsOf = (enemy: EnemyName): EnemySource['discs'] => {
  const periods = storyPeriods(enemy);
  const [first, last] = [periods[0]?.[0] ?? 0, periods.at(-1)?.[1] ?? 0];
  return [discOf(first), discOf(last)];
};

/** The enemies that have an item, with the largest quantities first. */
export const enemiesWith = (item: number, kind: 'mug' | 'drop') =>
  ALL_ENEMIES.flatMap((enemy): EnemySource[] => {
    const { levelGroups, [kind]: groups } = ENEMIES[enemy];
    const found = groups.map((stacks) => stacks.find(([id]) => id === item));
    const stacks = found.filter((stack) => stack !== undefined);
    if (!stacks.length) return [];
    const first = found.findIndex(Boolean);
    const last = found.findLastIndex(Boolean);
    return [
      {
        enemy,
        smallest: Math.min(...stacks.map(([, smallest]) => smallest)),
        largest: Math.max(...stacks.map(([, , largest]) => largest)),
        ...(stacks.length < found.length && {
          levels: {
            from: levelGroups[first],
            to: (levelGroups[last + 1] ?? HIGHEST_LEVEL + 1) - 1,
          },
        }),
        discs: discsOf(enemy),
      },
    ];
  }).sort((a, b) => b.largest - a.largest);

/** The order of the icons in the list. */
export const ITEM_SOURCES = ['shop', 'mug', 'drop', 'refine', 'gift'] as const;
export type ItemSource = (typeof ITEM_SOURCES)[number];
/** The sources that the discs relate to the story. */
export const STORY_SOURCES = ['shop', 'mug', 'drop', 'gift'] as const;
export type StorySource = (typeof STORY_SOURCES)[number];

/** The ends are always points of the story, because these have a name. */
export const periodsOfEnemy = (enemy: EnemyName): Period[] =>
  storyPeriods(enemy).map(([first, last]) => {
    const until = nextPoint(last);
    return Number.isFinite(until) ? [first, until] : [first];
  });

export const periodsOf = (item: number, source: StorySource): Period[] => {
  const found = {
    shop: () => shopsOfItem(item).flatMap(({ periods }) => periods),
    mug: () =>
      enemiesWith(item, 'mug').flatMap(({ enemy }) => periodsOfEnemy(enemy)),
    drop: () =>
      enemiesWith(item, 'drop').flatMap(({ enemy }) => periodsOfEnemy(enemy)),
    gift: () => giftsOf(item).flatMap(({ periods }) => periods),
  }[source]();
  return joinedPeriods(found);
};

const SOLD = new Set(SHOPS.flatMap(stockOf).map(({ item }) => item));
export const isSold = (item: number) => SOLD.has(item);
const idsOf = (kind: 'mug' | 'drop', enemies = ALL_ENEMIES) =>
  new Set(
    enemies.flatMap((enemy) => ENEMIES[enemy][kind].flat().map(([id]) => id)),
  );
let IDS: Record<ItemSource, Set<number>>;
perEdition(() => {
  IDS = {
    shop: SOLD,
    mug: idsOf('mug'),
    drop: idsOf('drop'),
    refine: new Set(
      REFINEMENTS.flatMap(({ to }) => (to.type === 'item' ? [to.id] : [])),
    ),
    gift: new Set(GIFTS.flatMap(({ items }) => items.map(({ item }) => item))),
  };
});
export const sourcesOf = (item: number) =>
  ITEM_SOURCES.filter((source) => IDS[source].has(item));

/** An item that only the story gives is a secret until its first event. */
export const isItemLater = (item: number, story: number) => {
  if (sourcesOf(item).join() !== 'gift') return false;
  return giftsOf(item).every(
    ({ periods }) => stateAt(periods, story) === 'later',
  );
};

/** The items that the player can buy, steal, win or receive. `thingsAt` adds the refinements. */
export const itemsAt = (story: number) => {
  const enemies = ALL_ENEMIES.filter((enemy) =>
    isPresent(enemy, { story, average: null }),
  );
  return new Set([
    ...SHOPS.filter((shop) => stateOfShop(shop, story) === 'now')
      .flatMap(stockOf)
      .map(({ item }) => item),
    ...idsOf('mug', enemies),
    ...idsOf('drop', enemies),
    ...GIFTS.flatMap((gift) =>
      gift.items
        .filter(
          ({ periods = gift.periods }) => stateAt(periods, story) === 'now',
        )
        .map(({ item }) => item),
    ),
  ]);
};

export const ITEM_FILTERS = [
  'all',
  'recovery',
  'battle',
  'gf',
  'ammo',
  'material',
  'blueMagic',
  'attribute',
  'magazine',
  'available',
] as const;
const GF_KINDS = ['gf', 'gfAbility', 'compatibility'] as const;
export type ItemFilter = (typeof ITEM_FILTERS)[number];
export const filterItems = (
  filter: ItemFilter,
  available: ReadonlySet<string | number>,
) => {
  if (filter === 'all') return ITEMS;
  if (filter === 'available')
    return ITEMS.filter(({ id }) => available.has(id));
  const kinds: readonly ItemKind[] = filter === 'gf' ? GF_KINDS : [filter];
  return ITEMS.filter(({ kind }) => kinds.includes(kind));
};

export const byKind = (items: Item[]) =>
  ITEM_KINDS.flatMap((kind) => {
    const entries = items.filter((item) => item.kind === kind);
    return entries.length ? [{ kind, entries }] : [];
  });

export const ITEM_COLUMNS = ['price', 'sellPrice'] as const;
export type ItemColumn = (typeof ITEM_COLUMNS)[number];
/** The price at which the player can buy it. */
export const itemValue = (item: Item, column: ItemColumn) =>
  column === 'price' && !isSold(item.id) ? 0 : item[column];

let PERIOD_ENDS: Set<number | undefined>;
perEdition(() => {
  PERIOD_ENDS = new Set(
    [
      ...ZONES,
      ...DRAW_POINTS,
      ...SHOPS,
      ...GIFTS,
      ...GIFTS.flatMap(({ items }) => items),
      ...PLAYERS,
    ].flatMap(({ periods }) => periods?.flat()),
  );
});
/** The story values at which something of the site opens or closes. */
export const isPeriodEnd = (story: number) => PERIOD_ENDS.has(story);

/** The enemies that the player can change into a card. */
const CARD_ENEMIES = Map.groupBy(
  ALL_ENEMIES.flatMap((enemy) =>
    ENEMIES[enemy].cards.map((card) => ({ card, enemy })),
  ),
  ({ card }) => card,
);
/** The player has these two Guardian Forces from the start: Quezacotl and Shiva. */
const FIRST_CARDS = [82, 83];
const CHARACTER_CARDS: Record<number, Character> = {
  102: 'selphie',
  103: 'quistis',
  104: 'irvine',
  105: 'zell',
  106: 'rinoa',
  109: 'squall',
};
/** A card has the name of an enemy, of a Guardian Force or of a character. */
export const isCardLater = (card: number, story: number) => {
  if (FIRST_CARDS.includes(card) || story === LAST_POINT) return false;
  if (CHARACTER_CARDS[card])
    return isCharacterLater(CHARACTER_CARDS[card], story);
  const enemies = CARD_ENEMIES.get(card) ?? [];
  return !enemies.some(({ enemy }) => firstStory(enemy) <= story);
};
