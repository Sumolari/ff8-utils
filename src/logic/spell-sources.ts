import type { SpellName } from '@/models/spell';
import { isAbilityAt } from './availability';
import { cardsAt } from './cards';
import { pointsOfSpell } from './draw-points';
import { perEdition } from './edition';
import { ALL_ENEMIES, ENEMIES } from './enemies';
import { itemsAt, REFINEMENTS, type Refinement } from './items';
import { ALL_SPELLS } from './spells';

/** The order of the icons in the list. */
export const SPELL_SOURCES = ['enemy', 'point', 'refine', 'card'] as const;
export type SpellSource = (typeof SPELL_SOURCES)[number];

const INTO_SPELLS = Map.groupBy(
  REFINEMENTS.filter(({ to }) => to.type === 'spell'),
  ({ to }) => to.id as SpellName,
);
/** The items and the spells that change into a spell. */
export const refinedIntoSpell = (spell: SpellName) =>
  INTO_SPELLS.get(spell) ?? [];

/** No card changes into a spell. The cards change into the items that change into a spell. */
const CARDS_INTO_ITEMS = new Map(
  ALL_SPELLS.map((spell) => {
    const items = new Set(
      refinedIntoSpell(spell).flatMap(({ from }) =>
        from.type === 'item' ? [from.id] : [],
      ),
    );
    return [
      spell,
      REFINEMENTS.filter(
        ({ from, to }) =>
          from.type === 'card' && to.type === 'item' && items.has(to.id),
      ),
    ];
  }),
);
export const cardsForSpell = (spell: SpellName) =>
  CARDS_INTO_ITEMS.get(spell) ?? [];

/** The abilities that can help to get a spell, also with several refinements, in the order of the game. */
export const SPELL_ABILITIES = (() => {
  const keyOf = ({ type, id }: Pick<Refinement['from'], 'type' | 'id'>) =>
    `${type} ${id}`;
  const useful = new Set(ALL_SPELLS.map((id) => keyOf({ type: 'spell', id })));
  let count = 0;
  while (count !== useful.size) {
    count = useful.size;
    for (const { from, to } of REFINEMENTS)
      if (useful.has(keyOf(to))) useful.add(keyOf(from));
  }
  const abilities = REFINEMENTS.filter(
    ({ from, to }) => from.type !== 'card' && useful.has(keyOf(to)),
  ).map(({ ability }) => ability);
  return [...new Set(abilities)].sort((a, b) => a - b);
})();

const hasSource: Record<SpellSource, (spell: SpellName) => boolean> = {
  enemy: (spell) =>
    ALL_ENEMIES.some((enemy) => ENEMIES[enemy].draw.flat().includes(spell)),
  point: (spell) => pointsOfSpell(spell).length > 0,
  refine: (spell) => refinedIntoSpell(spell).length > 0,
  card: (spell) => cardsForSpell(spell).length > 0,
};
let SOURCES: Map<SpellName, SpellSource[]>;
perEdition(() => {
  SOURCES = new Map(
    ALL_SPELLS.map((spell) => [
      spell,
      SPELL_SOURCES.filter((source) => hasSource[source](spell)),
    ]),
  );
});
export const sourcesOfSpell = (spell: SpellName) => SOURCES.get(spell) ?? [];

/** If the player has the ability that changes the item of a card into the spell. */
export const isUsefulCard = (
  spell: SpellName,
  { to }: Refinement,
  story: number,
) =>
  refinedIntoSpell(spell).some(
    ({ ability, from }) =>
      from.type === 'item' && from.id === to.id && isAbilityAt(ability, story),
  );

interface Options {
  /** If the player can draw the spell. */
  hasSpell: (spell: SpellName) => boolean;
  /** If the player refines the items that they find and the spells. */
  refinesItems: boolean;
  /** If the player refines cards, and also the items that come from them. */
  refinesCards: boolean;
  /** The abilities that the player does not use. */
  skippedAbilities?: ReadonlySet<number>;
}
type Things = Record<Refinement['from']['type'], Set<string | number>>;

/** All the things that the player can get, also with several refinements one after the other. */
export const thingsAt = (
  story: number,
  { hasSpell, refinesItems, refinesCards, skippedAbilities }: Options,
): Things => {
  const things: Things = {
    item: new Set(refinesItems ? itemsAt(story) : []),
    card: new Set(cardsAt(story)),
    spell: new Set(ALL_SPELLS.filter(hasSpell)),
  };
  let left = REFINEMENTS.filter(
    ({ ability, from }) =>
      isAbilityAt(ability, story) &&
      !skippedAbilities?.has(ability) &&
      (refinesCards || from.type !== 'card') &&
      (refinesItems || from.type !== 'spell'),
  );
  while (true) {
    const ready = left.filter(({ from }) => things[from.type].has(from.id));
    if (!ready.length) return things;
    for (const { to } of ready) things[to.type].add(to.id);
    left = left.filter((entry) => !ready.includes(entry));
  }
};

/** Return a test: the player can do a refinement. */
export const refinableAt =
  (story: number, things: Things) =>
  ({ ability, from }: Refinement) =>
    isAbilityAt(ability, story) && things[from.type].has(from.id);
