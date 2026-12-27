// When the player can get each ability and each Guardian Force for the first time.
import type { SpellName } from '@/models/spell';
import { PLAYERS } from './card-players';
import { CARDS, isUnique, levelOfCard, ownersOf } from './cards';
import { pointsOfSpell } from './draw-points';
import { ALL_ENEMIES, ENEMIES, type EnemyName, firstStory } from './enemies';
import {
  ABILITIES,
  type Ability,
  FAMILIAR,
  type GfName,
  GUARDIAN_FORCES,
  type GuardianForce,
  gfOf,
  learnersOf,
  teachersOf,
} from './guardian-forces';
import {
  enemiesWith,
  giftsOf,
  ITEMS,
  periodsOfEnemy,
  REFINEMENTS,
  WEAPONS,
} from './items';
import { shopsOfItem, stockEntry, WEAPON_SHOPS } from './shops';
import { ALL_SPELLS } from './spells';
import { joinedPeriods, nextPoint, type Period } from './story';

const NEVER = Number.POSITIVE_INFINITY;
type Kind = 'ability' | 'card' | 'gf' | 'item' | 'spell';

const first = new Map<string, number>();
const keyOf = (kind: Kind, id: string | number) => `${kind} ${id}`;
const firstOf = (kind: Kind, id: string | number) =>
  first.get(keyOf(kind, id)) ?? NEVER;

const startOf = (periods: Period[] = []) =>
  Math.min(...periods.map(([from]) => from));
const earliest = (enemies: EnemyName[] = []) =>
  Math.min(...enemies.map(firstStory));

const firstItem = (item: number) =>
  Math.min(
    ...shopsOfItem(item).map((shop) =>
      Math.max(
        startOf(shop.periods),
        stockEntry(shop, item)?.isRare ? firstOf('ability', FAMILIAR) : 0,
      ),
    ),
    ...(['mug', 'drop'] as const).map((kind) =>
      earliest(enemiesWith(item, kind).map(({ enemy }) => enemy)),
    ),
    ...giftsOf(item).map(({ periods }) => startOf(periods)),
  );

const firstSpell = (spell: SpellName) =>
  Math.min(
    earliest(
      ALL_ENEMIES.filter((enemy) => ENEMIES[enemy].draw.flat().includes(spell)),
    ),
    ...pointsOfSpell(spell).map(({ periods }) => startOf(periods)),
  );

const firstCard = ({ id, change, drop, given }: (typeof CARDS)[number]) => {
  const players = isUnique(id)
    ? ownersOf(id)
    : PLAYERS.filter(({ levels }) => levels.includes(levelOfCard(id)));
  return Math.min(
    earliest([...change, ...drop, ...(given ?? [])]),
    ...players.map(({ periods }) => startOf(periods)),
  );
};

const firstGf = ({ battle, draw, item, needs = [], zones }: GuardianForce) => {
  if (zones) return 0;
  if (battle || draw) return Math.min(earliest(battle), earliest(draw));
  return Math.max(
    firstOf('item', item as number),
    ...needs.map((other) => firstOf('item', other.item)),
  );
};

const firstAbility = ({ id }: Ability) =>
  Math.min(
    ...learnersOf(id).map(({ gf }) => firstOf('gf', gf.id)),
    ...teachersOf(id).map((item) => firstOf('item', item)),
  );

/** One thing can need another one, so the calculation repeats until it finds no lower value. */
function calculate() {
  const lower = (kind: Kind, id: string | number, value: number) => {
    if (value >= firstOf(kind, id)) return false;
    first.set(keyOf(kind, id), value);
    return true;
  };
  const step = () =>
    [
      ...ITEMS.map(({ id }) => lower('item', id, firstItem(id))),
      ...ALL_SPELLS.map((spell) => lower('spell', spell, firstSpell(spell))),
      ...CARDS.map((card) => lower('card', card.id, firstCard(card))),
      ...REFINEMENTS.map(({ ability, from, to }) =>
        lower(
          to.type,
          to.id,
          Math.max(firstOf('ability', ability), firstOf(from.type, from.id)),
        ),
      ),
      ...GUARDIAN_FORCES.map((gf) => lower('gf', gf.id, firstGf(gf))),
      ...ABILITIES.map((entry) =>
        lower('ability', entry.id, firstAbility(entry)),
      ),
    ].some(Boolean);
  while (step());
}
calculate();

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
