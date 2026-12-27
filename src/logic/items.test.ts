import { describe, expect, it } from 'vitest';
import {
  chanceOfNothing,
  enemiesWith,
  filterItems,
  GIFTS,
  GIVER_MODELS,
  giftsOf,
  ITEMS,
  isItemLater,
  itemOf,
  itemsAt,
  percentOf,
  periodsOf,
  placesOfUse,
  refinedFrom,
  refinedInto,
  STORY_SOURCES,
  sourcesOf,
  WEAPONS,
  weaponsWith,
} from './items';
import {
  filterShops,
  SHOPS,
  STOCK_GROUPS,
  shopOfGroup,
  shopsOfItem,
  shopsOfZone,
  stateOfShop,
  stockEntry,
  stockOf,
} from './shops';
import { ALL_POINTS, placeOfNow } from './story';

const POTION = 1;
const PHOENIX_DOWN = 7;
const LAST = 4050;

describe('items', () => {
  it('have the prices of the shops', () => {
    expect(ITEMS).toHaveLength(198);
    expect(itemOf(POTION)).toMatchObject({ price: 100, sellPrice: 50 });
    expect(itemOf(PHOENIX_DOWN)).toMatchObject({ price: 500, sellPrice: 250 });
  });

  it('know where the player gets them', () => {
    expect(sourcesOf(PHOENIX_DOWN)).toEqual([
      'shop',
      'mug',
      'drop',
      'refine',
      'gift',
    ]);
    const noSource = ITEMS.filter(({ id }) => !sourcesOf(id).length);
    expect(noSource.map(({ id }) => id)).toEqual([32, 65, 100, 165]);
  });

  it('know where the player uses them', () => {
    expect(placesOfUse(itemOf(PHOENIX_DOWN))).toEqual([
      'menu',
      'battle',
      'refinement',
    ]);
  });

  it('have refinements in the two directions', () => {
    for (const { id } of ITEMS) {
      for (const { to } of refinedFrom(id)) expect(to.id).toBe(id);
      for (const { from } of refinedInto(id)) expect(from.id).toBe(id);
    }
  });

  it('have periods that start and end at points of the story', () => {
    for (const { id } of ITEMS)
      for (const source of ['mug', 'drop'] as const)
        expect(ALL_POINTS).toEqual(
          expect.arrayContaining(
            periodsOf(id, source)
              .flat()
              .filter((point) => point !== undefined),
          ),
        );
  });

  it('have periods in order, without contact between them', () => {
    for (const { id } of ITEMS)
      for (const source of STORY_SOURCES) {
        const periods = periodsOf(id, source);
        for (const [index, [from]] of periods.entries())
          if (index) expect(from).toBeGreaterThan(periods[index - 1][1] ?? 0);
      }
  });

  it('have the quantities and the levels of the enemies', () => {
    const sources = enemiesWith(PHOENIX_DOWN, 'drop');
    expect(sources).toHaveLength(8);
    expect(sources.find(({ enemy }) => enemy === 'elite-soldier')).toEqual({
      enemy: 'elite-soldier',
      smallest: 1,
      largest: 1,
      levels: { from: 1, to: 29 },
      discs: ['1', '3'],
    });
  });

  it('are available with a shop, an enemy or a gift', () => {
    const count = (story: number) =>
      filterItems('available', itemsAt(story)).length;
    expect(count(0)).toBeLessThan(count(LAST));
    expect(itemsAt(1750).has(PHOENIX_DOWN)).toBe(true);
  });

  it('are spoilers only when all their gifts come later', () => {
    expect(isItemLater(PHOENIX_DOWN, 0)).toBe(false);
    const later = ITEMS.filter(({ id }) => isItemLater(id, 0));
    expect(later.length).toBeGreaterThan(0);
    expect(later.some(({ id }) => isItemLater(id, LAST))).toBe(false);
  });
});

describe('gifts', () => {
  it('have a model or a mark in the data', () => {
    for (const { model } of GIFTS)
      if (model) expect(GIVER_MODELS).toContain(model);
    expect(giftsOf(PHOENIX_DOWN)).toHaveLength(4);
  });

  it('have a chance in percent', () => {
    expect(percentOf(256)).toBe(100);
    expect(percentOf(1)).toBe(1);
    const magazines = GIFTS.find(
      ({ relation, zone, items }) =>
        relation === 'random' &&
        zone === giftsOf(PHOENIX_DOWN)[1].gift.zone &&
        items.some(({ item }) => item === PHOENIX_DOWN),
    );
    if (!magazines) throw new Error('The magazines are not in the data');
    expect(percentOf(chanceOfNothing(magazines))).toBe(69);
  });

  it('have something else to show when they have a relation', () => {
    for (const { cards = [], items, relation } of GIFTS)
      expect(Boolean(relation)).toBe(items.length + cards.length > 1);
  });
});

describe('weapons', () => {
  it('need items that exist', () => {
    expect(WEAPONS).toHaveLength(28);
    for (const { index, items } of WEAPONS)
      for (const { item } of items)
        expect(weaponsWith(item).map((weapon) => weapon.index)).toContain(
          index,
        );
  });
});

describe('shops', () => {
  it('have items or weapons', () => {
    expect(SHOPS).toHaveLength(22);
    expect(filterShops('items', 0)).toHaveLength(15);
    expect(filterShops('weapons', 0)).toHaveLength(7);
    for (const shop of filterShops('items', 0))
      expect(stockOf(shop)).toHaveLength(16);
  });

  it('are open in a part of the story', () => {
    expect(filterShops('available', 1750)).toHaveLength(18);
    const dollet = SHOPS[2];
    expect(stateOfShop(dollet, 0)).toBe('later');
    expect(stateOfShop(dollet, 65)).toBe('now');
    expect(stateOfShop(dollet, LAST)).toBe('gone');
  });

  it('are in the lists of their items and zones', () => {
    for (const shop of SHOPS) {
      expect(shopsOfZone(shop.zone)).toContain(shop);
      for (const { item } of stockOf(shop)) {
        expect(shopsOfItem(item)).toContain(shop);
        expect(stockEntry(shop, item)?.item).toBe(item);
      }
    }
  });

  it('share a column when they have the same stock', () => {
    expect(STOCK_GROUPS.flat()).toHaveLength(15);
    const shared = STOCK_GROUPS.find((shops) => shops.length > 1) ?? [];
    expect(shared.length).toBeGreaterThan(1);
    const open = shopOfGroup(shared, LAST);
    expect(shared).toContain(open);
  });
});

describe('the point of the user in some periods', () => {
  it.each([
    [0, 'before', 0],
    [10, 'first', 0],
    [15, 'inside', 0],
    [20, 'last', 0],
    [25, 'before', 1],
    [30, 'first', 1],
    [LAST, 'inside', 1],
  ])('at %i is %s', (story, place, index) => {
    expect(placeOfNow([[10, 20], [30]], story)).toEqual({ place, index });
  });

  it('is after all of them', () => {
    expect(placeOfNow([[10, 20]], 25)).toEqual({ place: 'before', index: 1 });
  });
});
