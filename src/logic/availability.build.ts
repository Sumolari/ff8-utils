// The first story value at which the player can get each thing. See integrations/build-time.ts.
import { EDITIONS } from '@/data/editions';
import { PLAYERS } from './card-players';
import { CARDS, isUnique, levelOfCard, ownersOf } from './cards';
import { pointsOfSpell } from './draw-points';
import { forEditions } from './edition';
import { ALL_ENEMIES, ENEMIES, type EnemyName, firstStory } from './enemies';
import {
  ABILITIES,
  FAMILIAR,
  GUARDIAN_FORCES,
  type GuardianForce,
  learnersOf,
  teachersOf,
} from './guardian-forces';
import { giftsOf, ITEMS, REFINEMENTS } from './items';
import { shopsOfItem, stockEntry } from './shops';
import { ALL_SPELLS } from './spells';
import { startOf } from './story';

const NEVER = Number.POSITIVE_INFINITY;
type Kind = 'ability' | 'card' | 'gf' | 'item' | 'spell';

const keyOf = (kind: Kind, id: string | number) => `${kind} ${id}`;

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

/** Without the things that the player can never get. */
export const FIRST_STORIES = forEditions(EDITIONS, () => {
  const firstOf = calculate();
  const storiesOf = (
    kind: Kind,
    things: { id: string | number }[],
  ): Record<string, number> =>
    Object.fromEntries(
      things
        .map(({ id }) => [id, firstOf(kind, id)] as const)
        .filter(([, story]) => story < NEVER),
    );
  return {
    ability: storiesOf('ability', ABILITIES),
    gf: storiesOf('gf', GUARDIAN_FORCES),
    item: storiesOf('item', ITEMS),
  };
});
