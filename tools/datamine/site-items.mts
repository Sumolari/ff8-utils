// The items, the shops and the gifts, in the form that the site uses.

import type { Actor } from './actors.mts';
import englishNames from './english-names.json' with { type: 'json' };
import {
  FIRST_WEAPON_SHOP,
  GIFTS,
  type GiftSource,
  SHOPS,
} from './item-sources.mts';
import actorTable from './output/actors.json' with { type: 'json' };
import itemTable from './output/items.json' with { type: 'json' };
import spanishNames from './output/names.json' with { type: 'json' };
import refinements from './output/refinements.json' with { type: 'json' };
import shopTable from './output/shops.json' with { type: 'json' };
import weaponTable from './output/weapons.json' with { type: 'json' };
import { joined, type StoryPeriod, ZONES, zoneOfField } from './places.mts';
import { PICTURES, sceneOfField } from './site-places.mts';
import { SPELL_KEYS } from './tables.mts';

export const ACTORS = actorTable as unknown as Record<string, Actor[]>;

/** The groups of the site, with the numbers of their icons in the menu of the game. */
const KINDS: Record<string, number[]> = {
  recovery: [0, 1, 21, 6],
  battle: [7],
  gf: [3, 13, 4, 11, 18, 5],
  gfAbility: [17],
  ammo: [8],
  material: [10],
  blueMagic: [19],
  compatibility: [16],
  attribute: [20],
  magazine: [9],
  special: [12, 15, 14],
};

const kindOf = (id: number) => {
  const { kind } = itemTable[id];
  const found = Object.keys(KINDS).find((name) => KINDS[name].includes(kind));
  if (!found) throw new Error(`The item ${id} has an unknown kind ${kind}`);
  return found;
};

/** The game divides the product of the price and the rate, and gives a minimum of 1. */
const SELL_DIVISOR = 20;
const siteItem = (id: number) => {
  const { price, sellRate, inMenu } = itemTable[id];
  return {
    id,
    kind: kindOf(id),
    price,
    sellPrice: Math.max(1, Math.floor((price * sellRate) / SELL_DIVISOR)),
    ...(inMenu && { inMenu }),
  };
};

const ITEM_IDS = itemTable.map(({ id }) => id).filter(Boolean);

/** The first weapon of each character. The game has them in this order. */
const FIRST_WEAPONS: Record<string, number> = {
  squall: 0,
  zell: 7,
  irvine: 11,
  quistis: 15,
  rinoa: 19,
  selphie: 24,
};
const characterOfWeapon = (weapon: number) =>
  Object.keys(FIRST_WEAPONS).findLast((name) => FIRST_WEAPONS[name] <= weapon);

const idOf = ({ type, id }: { type: string; id: number }) =>
  type === 'spell' ? SPELL_KEYS[id - 1] : id;

const periodsOfZone = (id: number | undefined): StoryPeriod[] => {
  const zone = ZONES.find((entry) => entry.id === id);
  if (!zone) throw new Error(`There is no zone ${id}`);
  return zone.periods;
};

export function placeOf(
  field: number,
  actor: Actor | undefined,
  known?: [x: number, y: number],
) {
  const scene = sceneOfField.get(field) as string;
  const mark = known ?? actor?.marks[0];
  const { width, height } = PICTURES[scene];
  const inside = (value: number, limit: number) =>
    Math.max(0, Math.min(limit, value));
  return {
    scene,
    ...(mark && { mark: [inside(mark[0], width), inside(mark[1], height)] }),
  };
}

const siteShops = () =>
  SHOPS.map(({ id, shop, field, periods }) => {
    const zone = zoneOfField(field) as number;
    const actor = ACTORS[field].find(({ shops }) => shops?.includes(shop));
    return {
      id,
      ...(shop < FIRST_WEAPON_SHOP && { stock: shop }),
      zone,
      ...placeOf(field, actor),
      periods: periods ?? periodsOfZone(zone),
    };
  });

const siteStock = () =>
  Object.fromEntries(
    [...new Set(SHOPS.map(({ shop }) => shop))]
      .filter((shop) => shop < FIRST_WEAPON_SHOP)
      .map((shop) => [
        shop,
        shopTable.stock[shop].map(({ item, familiarOnly }) => ({
          item,
          ...(familiarOnly && { isRare: true }),
        })),
      ]),
  );

const PERSON = /^p/;
/** The script that gives the items, or the character that gives them in the dialogue. */
export function actorOf({ field, entity, items }: GiftSource) {
  if (field === undefined) return undefined;
  return ACTORS[field].find((actor) =>
    entity === undefined
      ? items.some(({ item }) => actor.items?.includes(item))
      : actor.entity === entity,
  );
}

const modelOfGift = (gift: GiftSource) => {
  const model = actorOf(gift)?.model;
  return !gift.isFound && model && PERSON.test(model) ? model : undefined;
};

function siteGift(gift: GiftSource) {
  const { id, field, mark, character, isFound, relation, items, cards } = gift;
  const zone = field === undefined ? gift.zone : zoneOfField(field);
  const model = modelOfGift(gift);
  const ofItems = items.flatMap((item) => item.periods ?? []);
  const periods =
    gift.periods ?? (ofItems.length ? joined(ofItems) : periodsOfZone(zone));
  return {
    id,
    zone,
    ...(field !== undefined && placeOf(field, actorOf(gift), mark)),
    ...(model && { model }),
    ...(character && !isFound && { character }),
    ...(relation && { relation }),
    ...(cards && { cards }),
    periods,
    items: items.map(({ amount = 1, ...item }) => ({ ...item, amount })),
  };
}

/** The 3D models of the characters that give an item. */
export const GIVER_MODELS = [
  ...new Set(GIFTS.flatMap((gift) => modelOfGift(gift) ?? [])),
].sort();

export function siteItems() {
  return {
    items: {
      items: ITEM_IDS.map(siteItem),
      refinements: refinements.map(({ ability, from, to }) => ({
        ability: englishNames.menuAbilities.indexOf(ability),
        from: { ...from, id: idOf(from) },
        to: { ...to, id: idOf(to) },
      })),
      weapons: weaponTable.map(({ price, items }, id) => ({
        character: characterOfWeapon(id),
        price,
        items: items.map(([item, amount]) => ({ item, amount })),
      })),
    },
    shops: { shops: siteShops(), stock: siteStock() },
    gifts: { gifts: GIFTS.map(siteGift), models: GIVER_MODELS },
  };
}

export function itemNames(language: 'en' | 'es') {
  const isEnglish = language === 'en';
  const english: Record<string, string> = englishNames.itemDescriptions;
  return {
    itemDescriptions: Object.fromEntries(
      ITEM_IDS.map((id) => [
        id,
        isEnglish ? english[id] : spanishNames.itemDescriptions[id],
      ]),
    ),
    weapons: isEnglish ? englishNames.weapons : spanishNames.weapons,
    menuAbilities: isEnglish
      ? englishNames.menuAbilities
      : spanishNames.menuAbilities,
    shops: Object.fromEntries(
      SHOPS.map(({ id, name, column, note }) => [
        id,
        {
          name: name[language],
          ...(column && { column: column[language] }),
          ...(note && { note: note[language] }),
        },
      ]),
    ),
    gifts: Object.fromEntries(
      GIFTS.map(({ id, who, how }) => [
        id,
        { who: who[language], how: how[language] },
      ]),
    ),
  };
}
