import { describe, expect, it } from 'vitest';
import { itemsAt, REFINEMENTS } from './items';
import {
  cardsForSpell,
  refinableAt,
  refinedIntoSpell,
  sourcesOfSpell,
} from './spell-sources';
import { ALL_SPELLS } from './spells';

describe('the sources of a spell', () => {
  it('include the items and the spells that change into it', () => {
    const types = refinedIntoSpell('fira').map(({ from }) => from.type);
    expect(types).toContain('item');
    expect(types).toContain('spell');
  });

  it('include the cards that change into these items', () => {
    const items = refinedIntoSpell('fira').map(({ from }) => from.id);
    const cards = cardsForSpell('fira');
    expect(cards.length).toBeGreaterThan(0);
    for (const { from, to } of cards) {
      expect(from.type).toBe('card');
      expect(items).toContain(to.id);
    }
  });

  it('never have a card that changes into the spell itself', () => {
    const direct = REFINEMENTS.filter(
      ({ from, to }) => from.type === 'card' && to.type === 'spell',
    );
    expect(direct).toEqual([]);
  });

  it('have at least one way for each spell', () => {
    for (const spell of ALL_SPELLS)
      expect(sourcesOfSpell(spell), spell).not.toEqual([]);
  });

  it('are available only if the player can get the first thing', () => {
    const isRefinable = refinableAt(0, () => false);
    const items = itemsAt(0);
    for (const entry of refinedIntoSpell('ultima'))
      expect(isRefinable(entry)).toBe(items.has(entry.from.id as number));
    const [fromSpell] = refinedIntoSpell('fira').filter(
      ({ from }) => from.type === 'spell',
    );
    expect(isRefinable(fromSpell)).toBe(false);
    expect(refinableAt(0, () => true)(fromSpell)).toBe(true);
  });
});
