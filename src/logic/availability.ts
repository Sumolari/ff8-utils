// When the player can get each ability and each Guardian Force for the first time.
import { PLAYERS } from './card-players';
import { CARDS, isUnique, levelOfCard, ownersOf } from './cards';
import { pointsOfSpell } from './draw-points';
import { ALL_ENEMIES, ENEMIES, type EnemyName, firstStory } from './enemies';
import {
  ABILITIES,
  FAMILIAR,
  type GfName,
  GUARDIAN_FORCES,
  type GuardianForce,
  gfOf,
  learnersOf,
  teachersOf,
} from './guardian-forces';
import { giftsOf, ITEMS, periodsOfEnemy, REFINEMENTS, WEAPONS } from './items';
import { shopsOfItem, stockEntry, WEAPON_SHOPS } from './shops';
import { ALL_SPELLS } from './spells';
import { joinedPeriods, nextPoint, type Period } from './story';

const NEVER = Number.POSITIVE_INFINITY;
type Kind = 'ability' | 'card' | 'gf' | 'item' | 'spell';

const keyOf = (kind: Kind, id: string | number) => `${kind} ${id}`;

const startOf = (periods: Period[] = []) =>
  Math.min(...periods.map(([from]) => from));
const earliest = (enemies: EnemyName[] = []) =>
  Math.min(...enemies.map(firstStory));

/** The first story value at which an enemy gives each thing. */
const firstFromEnemies = <T>(thingsOf: (enemy: EnemyName) => T[]) => {
  const found = new Map<T, number>();
  for (const enemy of ALL_ENEMIES) {
    const story = firstStory(enemy);
    for (const thing of thingsOf(enemy))
      found.set(thing, Math.min(story, found.get(thing) ?? NEVER));
  }
  return found;
};

const firstCard = ({ id, change, drop, given }: (typeof CARDS)[number]) => {
  const players = isUnique(id)
    ? ownersOf(id)
    : PLAYERS.filter(({ levels }) => levels.includes(levelOfCard(id)));
  return Math.min(
    earliest([...change, ...drop, ...(given ?? [])]),
    ...players.map(({ periods }) => startOf(periods)),
  );
};

/** One thing can need another one, so the calculation repeats until it finds no lower value. */
function calculate() {
  const first = new Map<string, number>();
  const firstOf = (kind: Kind, id: string | number) =>
    first.get(keyOf(kind, id)) ?? NEVER;
  const lower = (kind: Kind, id: string | number, value: number) => {
    if (value >= firstOf(kind, id)) return false;
    first.set(keyOf(kind, id), value);
    return true;
  };

  const enemyItems = firstFromEnemies((enemy) => {
    const { mug, drop } = ENEMIES[enemy];
    return [...mug, ...drop].flat().map(([item]) => item);
  });
  const enemySpells = firstFromEnemies((enemy) => ENEMIES[enemy].draw.flat());
  /** The items that a shop sells only with the ability Familiar. */
  const rare: [item: number, story: number][] = [];
  for (const { id } of ITEMS) {
    lower('item', id, enemyItems.get(id) ?? NEVER);
    for (const { periods } of giftsOf(id)) lower('item', id, startOf(periods));
    for (const shop of shopsOfItem(id)) {
      const story = startOf(shop.periods);
      if (stockEntry(shop, id)?.isRare) rare.push([id, story]);
      else lower('item', id, story);
    }
  }
  for (const spell of ALL_SPELLS) {
    lower('spell', spell, enemySpells.get(spell) ?? NEVER);
    for (const { periods } of pointsOfSpell(spell))
      lower('spell', spell, startOf(periods));
  }
  for (const card of CARDS) lower('card', card.id, firstCard(card));

  const firstGf = ({
    battle,
    draw,
    item,
    needs = [],
    zones,
  }: GuardianForce) => {
    if (zones) return 0;
    if (battle || draw) return Math.min(earliest(battle), earliest(draw));
    return Math.max(
      firstOf('item', item as number),
      ...needs.map((other) => firstOf('item', other.item)),
    );
  };
  const abilities = ABILITIES.map(({ id }) => ({
    id,
    learners: learnersOf(id).map(({ gf }) => gf.id),
    teachers: teachersOf(id),
  }));
  const step = () =>
    [
      ...rare.map(([item, story]) =>
        lower('item', item, Math.max(story, firstOf('ability', FAMILIAR))),
      ),
      ...REFINEMENTS.map(({ ability, from, to }) =>
        lower(
          to.type,
          to.id,
          Math.max(firstOf('ability', ability), firstOf(from.type, from.id)),
        ),
      ),
      ...GUARDIAN_FORCES.map((gf) => lower('gf', gf.id, firstGf(gf))),
      ...abilities.map(({ id, learners, teachers }) =>
        lower(
          'ability',
          id,
          Math.min(
            ...learners.map((gf) => firstOf('gf', gf)),
            ...teachers.map((item) => firstOf('item', item)),
          ),
        ),
      ),
    ].some(Boolean);
  while (step());
  return firstOf;
}
let calculated: ReturnType<typeof calculate> | undefined;
const firstOf = (kind: Kind, id: string | number) => {
  calculated ??= calculate();
  return calculated(kind, id);
};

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
