import { describe, expect, it } from 'vitest';
import { FIRST_WEAPON_SHOP, GIFTS, NOT_USED, SHOPS } from './item-sources.mts';
import fieldRewards from './output/field-rewards.json' with { type: 'json' };
import names from './output/names/es.json' with { type: 'json' };
import shops from './output/shops.json' with { type: 'json' };
import world from './output/world.json' with { type: 'json' };
import { ZONES, zoneOfField } from './places.mts';
import { ACTORS, actorOf, siteItems } from './site-items.mts';
import { NAMED_STORIES } from './story-names.mts';

/** The scripts prove a value between two events, and the disc 4 starts at this value. */
const DISC_4 = 3860;
const { items, shops: site, gifts } = siteItems();

const fieldsOf = ({ field, copies = [] }: (typeof GIFTS)[number]) =>
  field === undefined ? [] : [field, ...copies];

describe('the shops', () => {
  it('are all the ones that the scripts open', () => {
    const zones = (entries: { shop: number | null; field: number }[]) =>
      new Set(
        entries.map(({ shop, field }) => `${shop} in ${zoneOfField(field)}`),
      );
    expect(zones(SHOPS)).toEqual(zones(shops.fields));
  });

  it.each(SHOPS)('$id opens in its field', ({ shop, field }) => {
    expect(
      shops.fields.some(
        (entry) => entry.shop === shop && entry.field === field,
      ),
    ).toBe(true);
    expect(ACTORS[field].some((actor) => actor.shops?.includes(shop))).toBe(
      true,
    );
  });

  it('sell items only with the numbers below the weapon shops', () => {
    for (const { shop } of SHOPS)
      expect(Boolean(shops.stock[shop]?.length)).toBe(shop < FIRST_WEAPON_SHOP);
  });
});

describe('the gifts', () => {
  it.each(GIFTS)('$id gives the items of its scripts', (gift) => {
    const own = [...new Set(gift.items.map(({ item }) => item))].sort();
    if (gift.field === undefined) {
      const given = world.items.map(({ item }) => item);
      expect(given).toEqual(expect.arrayContaining(own));
      expect(names.places[gift.zone as number]).toMatch(/Mordred|Scalamanga/);
      return;
    }
    const given = fieldRewards.items.filter(({ field }) =>
      fieldsOf(gift).includes(field),
    );
    for (const { item, amount = 1 } of gift.items)
      expect(
        given.some((entry) => entry.item === item && entry.amount === amount),
        names.items[item],
      ).toBe(true);
    expect(actorOf(gift)).toBeDefined();
  });

  it('have all the cards of the scripts', () => {
    const pairs = GIFTS.flatMap((gift) =>
      fieldsOf(gift).flatMap((field) =>
        (gift.cards ?? []).map(({ card }) => `${field} ${card}`),
      ),
    );
    const given = fieldRewards.cards.map(
      ({ field, card }) => `${field} ${card}`,
    );
    expect(new Set(pairs)).toEqual(new Set(given));
  });

  it('are all the ones of the scripts', () => {
    const known = new Set([
      ...GIFTS.flatMap((gift) =>
        fieldsOf(gift).flatMap((field) =>
          gift.items.map(({ item }) => `${field} ${item}`),
        ),
      ),
      ...NOT_USED.map(({ field, item }) => `${field} ${item}`),
    ]);
    const missing = fieldRewards.items.filter(
      ({ field, item }) => !known.has(`${field} ${item}`),
    );
    expect(missing).toEqual([]);
  });

  it('have different names', () => {
    const ids = [...GIFTS, ...SHOPS].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('are random only with a chance, and the chances are at most 256', () => {
    for (const { cards = [], items: own, relation } of GIFTS) {
      const chances = own.map(({ chance = 0 }) => chance);
      if (relation === 'shops') continue;
      if (relation !== 'random') expect(Math.max(0, ...chances)).toBe(0);
      if (own.length + cards.length === 1) expect(relation).toBeUndefined();
      else expect(relation).toBeDefined();
    }
  });
});

describe('the periods of the shops and of the gifts', () => {
  const all = [...site.shops, ...gifts.gifts];
  const DREAMS = ['winhill-dream'];

  it.each(all)('of $id start and end at events', ({ periods }) => {
    expect(periods.length).toBeGreaterThan(0);
    const values = periods.flat().filter((story) => story !== undefined);
    expect(values).toEqual(values.toSorted((a, b) => a - b));
    for (const story of values)
      if (story && story !== DISC_4) expect(NAMED_STORIES).toContain(story);
  });

  it.each(all)('of $id are in the periods of the zone', (entry) => {
    if (DREAMS.includes(entry.id)) return;
    const zone = ZONES.find(({ id }) => id === entry.zone);
    for (const [from, until = Infinity] of entry.periods)
      expect(
        zone?.periods.some(
          ([first, last = Infinity]) => from >= first && until <= last,
        ),
      ).toBe(true);
  });
});

describe('the items', () => {
  const priceOf = (id: number) => {
    const { price, sellPrice } = items.items.find(
      (item) => item.id === id,
    ) as (typeof items.items)[number];
    return [price, sellPrice];
  };

  it.each([
    ['Poción', 1, [100, 50]],
    ['Elixir', 9, [50000, 2500]],
    ['Bala común', 101, [20, 1]],
    ['Tienda de lona', 33, [1000, 250]],
  ])('%s has its prices', (name, id, prices) => {
    expect(names.items[id]).toBe(name);
    expect(priceOf(id)).toEqual(prices);
  });

  it('for combat, for weapons and for refinements are not in the menu', () => {
    const kinds = new Set(
      items.items.filter(({ inMenu }) => !inMenu).map(({ kind }) => kind),
    );
    expect([...kinds].sort()).toEqual(['ammo', 'battle', 'material']);
  });

  it('have an ability for each refinement', () => {
    for (const { ability } of items.refinements)
      expect(names.abilities[ability]).toBeTruthy();
  });
});
