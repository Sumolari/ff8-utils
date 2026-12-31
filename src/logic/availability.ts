// When the player can get each ability and each Guardian Force for the first time.
import { FIRST_STORIES } from './availability.build';
import { builtResult } from './edition';
import {
  ABILITIES,
  type GfName,
  GUARDIAN_FORCES,
  gfOf,
} from './guardian-forces';
import { periodsOfEnemy, WEAPONS } from './items';
import { WEAPON_SHOPS } from './shops';
import { joinedPeriods, nextPoint, type Period, startOf } from './story';

const firstStories = builtResult(FIRST_STORIES);
const firstOf = (kind: keyof typeof firstStories, id: string | number) =>
  firstStories[kind][id] ?? Number.POSITIVE_INFINITY;

export const firstStoryOfItem = (item: number) => firstOf('item', item);
export const firstStoryOfGf = (gf: GfName) => firstOf('gf', gf);
export const firstStoryOfAbility = (ability: number) =>
  firstOf('ability', ability);

/** A character starts with the first weapon. A shop makes the others, with items. */
export const firstStoryOfWeapon = (index: number) => {
  const { character, items } = WEAPONS[index];
  const isFirst = !WEAPONS.slice(0, index).some(
    (other) => other.character === character,
  );
  return isFirst
    ? 0
    : Math.max(
        Math.min(...WEAPON_SHOPS.map(({ periods }) => startOf(periods))),
        ...items.map(({ item }) => firstOf('item', item)),
      );
};

/** An ability stays, so the player can have it at all the points after the first one. */
const isAt = (from: number, story: number) => from < nextPoint(story);
export const isItemAt = (item: number, story: number) =>
  isAt(firstStoryOfItem(item), story);
export const isWeaponAt = (index: number, story: number) =>
  isAt(firstStoryOfWeapon(index), story);
export const isGfAt = (gf: GfName, story: number) =>
  isAt(firstStoryOfGf(gf), story);
export const isAbilityAt = (ability: number, story: number) =>
  isAt(firstStoryOfAbility(ability), story);

/** The parts of the story in which the player can get a Guardian Force that is not in the party. */
export const periodsOfGf = (name: GfName): Period[] => {
  const { battle, draw, zones } = gfOf(name);
  if (zones) return [[0]];
  if (!battle && !draw) return [[firstStoryOfGf(name)]];
  return joinedPeriods(
    [...(battle ?? []), ...(draw ?? [])].flatMap(periodsOfEnemy),
  );
};

export const ABILITY_FILTERS = [
  'all',
  'junction',
  'command',
  'stat',
  'character',
  'party',
  'gf',
  'menu',
  'refine',
  'available',
] as const;
export type AbilityFilter = (typeof ABILITY_FILTERS)[number];
export const filterAbilities = (filter: AbilityFilter, story: number) =>
  ABILITIES.filter(
    ({ id, kind }) =>
      filter === 'all' ||
      (filter === 'available' ? isAbilityAt(id, story) : filter === kind),
  );

export const GF_FILTERS = ['all', 'available', 'later'] as const;
export type GfFilter = (typeof GF_FILTERS)[number];
export const filterGfs = (filter: GfFilter, story: number) =>
  GUARDIAN_FORCES.filter(
    ({ id }) =>
      filter === 'all' || (filter === 'available') === isGfAt(id, story),
  );
