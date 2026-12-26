import type { SpellName } from '@/models/spell';
import { cardsAt } from './cards';
import { pointsOfSpell } from './draw-points';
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

const FROM_ENEMIES = new Set<string>(
  ALL_ENEMIES.flatMap((enemy) => ENEMIES[enemy].draw.flat()),
);
const hasSource: Record<SpellSource, (spell: SpellName) => boolean> = {
  enemy: (spell) => FROM_ENEMIES.has(spell),
  point: (spell) => pointsOfSpell(spell).length > 0,
  refine: (spell) => refinedIntoSpell(spell).length > 0,
  card: (spell) => cardsForSpell(spell).length > 0,
};
const SOURCES = new Map(
  ALL_SPELLS.map((spell) => [
    spell,
    SPELL_SOURCES.filter((source) => hasSource[source](spell)),
  ]),
);
export const sourcesOfSpell = (spell: SpellName) => SOURCES.get(spell) ?? [];

/** Return a test: the player can get the first thing of a refinement, without other refinements. */
export const refinableAt = (
  story: number,
  hasSpell: (spell: SpellName) => boolean,
) => {
  const items = itemsAt(story);
  const cards = cardsAt(story);
  return ({ from }: Refinement) => {
    if (from.type === 'spell') return hasSpell(from.id);
    return (from.type === 'item' ? items : cards).has(from.id);
  };
};
