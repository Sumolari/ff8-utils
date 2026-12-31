import shopsJson from '@/data/shops.json';
import type { Position } from './draw-points';
import { ofEdition } from './edition';
import { type Period, stateAt } from './story';
import type { Zone } from './zones';

const data = ofEdition('shops', shopsJson);

export interface Shop {
  /** Its place in the data, from 1. Links use it, because a name can be a spoiler. */
  number: number;
  id: string;
  /** Several shops can have the same stock. Without it, the shop improves weapons. */
  stock?: number;
  zone: Zone['id'];
  scene: string;
  mark?: Position;
  periods: Period[];
}
export interface StockEntry {
  item: number;
  /** The shop sells it only with an ability of the Guardian Forces. */
  isRare?: boolean;
}

export const SHOPS = (data.shops as unknown as Omit<Shop, 'number'>[]).map(
  (shop, index): Shop => ({ ...shop, number: index + 1 }),
);
const STOCK = data.stock as Record<string, StockEntry[]>;

export const isShop = (number: number) => Boolean(SHOPS[number - 1]);
export const shopOf = (number: number) => SHOPS[number - 1];
export const stateOfShop = ({ periods }: Shop, story: number) =>
  stateAt(periods, story);

export const stockOf = ({ stock }: Shop): StockEntry[] =>
  stock === undefined ? [] : STOCK[stock];
export const stockEntry = (shop: Shop, item: number) =>
  stockOf(shop).find((entry) => entry.item === item);

export const shopsOfZone = (zone: number) =>
  SHOPS.filter((shop) => shop.zone === zone);
export const shopsOfItem = (item: number) =>
  SHOPS.filter((shop) => stockEntry(shop, item));
export const WEAPON_SHOPS = SHOPS.filter(({ stock }) => stock === undefined);

export const SHOP_FILTERS = ['all', 'items', 'weapons', 'available'] as const;
export type ShopFilter = (typeof SHOP_FILTERS)[number];
export const filterShops = (filter: ShopFilter, story: number) =>
  SHOPS.filter((shop) => {
    if (filter === 'items') return shop.stock !== undefined;
    if (filter === 'weapons') return shop.stock === undefined;
    return filter === 'all' || stateOfShop(shop, story) === 'now';
  });

/** The shops with the same stock, in one group. */
export const STOCK_GROUPS = [
  ...Map.groupBy(
    SHOPS.filter(({ stock }) => stock !== undefined),
    ({ stock }) => stock,
  ).values(),
];
/** One shop of the group: the one that is open, or the next one that opens. */
export const shopOfGroup = (shops: Shop[], story: number) =>
  shops.find((shop) => stateOfShop(shop, story) === 'now') ??
  shops.find((shop) => stateOfShop(shop, story) === 'later') ??
  shops[0];
