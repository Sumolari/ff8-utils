import type { SpellName } from '@/models/spell';
import { ALL_SLOTS, type Slot, statOfSlot } from './slots';
import { type Effect, effectsOf, hasEffect, isSpell } from './spells';

export type Junctions = Partial<Record<Slot, SpellName>>;
export type Target = Slot | 'out';

export const slotOfSpell = (junctions: Junctions, spell: SpellName) =>
  (Object.keys(junctions) as Slot[]).find((slot) => junctions[slot] === spell);

/** The stat that gets the value of the spell. */
export const statOfSpell = (junctions: Junctions, spell: SpellName) => {
  const slot = slotOfSpell(junctions, spell);
  return slot && statOfSlot(slot);
};

export const release = (junctions: Junctions, slot: Slot): Junctions => {
  const { [slot]: _, ...others } = junctions;
  return others;
};

/**
 * Junctions a spell to a slot. A spell can be in one slot only, so it leaves its previous slot.
 * When the spell comes from another slot, the two spells change places if that is possible.
 */
export const place = (
  junctions: Junctions,
  spell: SpellName,
  target: Target,
  from: Slot | null = null,
): Junctions => {
  if (from === target) return junctions;
  const previous = slotOfSpell(junctions, spell);
  const without = previous ? release(junctions, previous) : junctions;
  if (target === 'out') return without;
  if (!hasEffect(spell, statOfSlot(target))) return junctions;

  const replaced = junctions[target];
  const canSwap =
    from !== null &&
    replaced !== undefined &&
    hasEffect(replaced, statOfSlot(from));
  return {
    ...without,
    [target]: spell,
    ...(canSwap ? { [from]: replaced } : {}),
  };
};

/** The sum of the percentages of an element or a status in some slots. */
export const totalEffect = (
  junctions: Junctions,
  slots: readonly Slot[],
  effect: Effect,
) =>
  slots.reduce((sum, slot) => {
    const spell = junctions[slot];
    return (
      sum + (spell ? (effectsOf(spell, statOfSlot(slot))[effect] ?? 0) : 0)
    );
  }, 0);

/** Keeps only the correct parts of saved junctions: the data can be old or edited. */
export const parseJunctions = (value: unknown): Junctions => {
  if (typeof value !== 'object' || value === null) return {};
  const saved = value as Record<string, unknown>;
  return ALL_SLOTS.reduce<Junctions>((junctions, slot) => {
    const spell = saved[slot];
    return isSpell(spell) && !slotOfSpell(junctions, spell)
      ? place(junctions, spell, slot)
      : junctions;
  }, {});
};
