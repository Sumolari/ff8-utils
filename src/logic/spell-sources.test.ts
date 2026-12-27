import { describe, expect, it } from 'vitest';
import type { SpellName } from '@/models/spell';
import { itemsAt, REFINEMENTS } from './items';
import {
  cardsForSpell,
  refinableAt,
  refinedIntoSpell,
  sourcesOfSpell,
  thingsAt,
} from './spell-sources';
import { ALL_SPELLS } from './spells';
import { LAST_POINT } from './story';

const PULSE_AMMO = 108;
const DARK_MATTER = 141;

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

  const isRefinable = (story: number, hasSpells = false, countsCards = true) =>
    refinableAt(
      story,
      thingsAt(story, { hasSpell: () => hasSpells, countsCards }),
    );
  const from = (spell: SpellName, id: number | string) => {
    const entry = refinedIntoSpell(spell).find((other) => other.from.id === id);
    if (!entry) throw new Error(`${id} does not change into ${spell}`);
    return entry;
  };

  it('need the ability and the first thing', () => {
    for (const entry of refinedIntoSpell('ultima'))
      expect(isRefinable(0, true)(entry)).toBe(false);
    const [fromSpell] = refinedIntoSpell('fira').filter(
      (entry) => entry.from.type === 'spell',
    );
    expect(isRefinable(LAST_POINT, true)(fromSpell)).toBe(true);
    expect(isRefinable(0, false)(fromSpell)).toBe(false);
  });

  it('count the items that come from other refinements', () => {
    const items = itemsAt(LAST_POINT);
    for (const item of [PULSE_AMMO, DARK_MATTER]) {
      expect(items.has(item)).toBe(false);
      expect(isRefinable(LAST_POINT)(from('ultima', item))).toBe(true);
    }
  });

  it('do not count the items that need cards, if the user does not count them', () => {
    const items = (countsCards: boolean) =>
      thingsAt(LAST_POINT, { hasSpell: () => false, countsCards }).item;
    const [all, own] = [items(true), items(false)];
    expect([...own].every((item) => all.has(item))).toBe(true);
    expect(own.size).toBeLessThan(all.size);
  });
});
