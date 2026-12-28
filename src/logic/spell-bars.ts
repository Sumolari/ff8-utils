import type { SpellName } from '@/models/spell';
import type { Stat } from '@/models/stat';
import { hasEffect, isPercentage, powerOf } from './spells';
import { MAX_POWER } from './spells.build';

/** The power from 0 to 1, in relation to the best spell for the stat. */
export const relativePower = (spell: SpellName, stat: Stat) =>
  powerOf(spell, stat) / MAX_POWER[stat];

/**
 * The widths of the two bars, in percent. The second bar is above the first one: it shows the
 * percentages from 100% to 200%.
 */
export const barWidths = (spell: SpellName | null, stat: Stat) => {
  if (!spell || !hasEffect(spell, stat)) return { width: 0, extra: 0 };
  const power = powerOf(spell, stat);
  return isPercentage(stat)
    ? { width: Math.min(100, power), extra: Math.max(0, power - 100) }
    : { width: relativePower(spell, stat) * 100, extra: 0 };
};
