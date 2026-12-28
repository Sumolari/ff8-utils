import magic from '@/data/magic.json';
import type { Element } from '@/models/element';
import type { Spell, SpellName } from '@/models/spell';
import type { Stat } from '@/models/stat';
import type { Status } from '@/models/status';
import { groupOfStat } from './slots';

const SPELLS = magic as Record<SpellName, Spell>;
export const ALL_SPELLS = Object.keys(magic) as SpellName[];

export type Effect = `${Element}` | `${Status}`;

export const isSpell = (value: unknown): value is SpellName =>
  typeof value === 'string' && Object.hasOwn(magic, value);

/** The elements or statuses that the spell changes, with their percentages. */
export const effectsOf = (spell: SpellName, stat: Stat) => {
  const value = SPELLS[spell][stat];
  return (typeof value === 'number' ? {} : value) as Partial<
    Record<Effect, number>
  >;
};

export const effectNames = (spell: SpellName, stat: Stat) =>
  Object.keys(effectsOf(spell, stat)) as Effect[];

export const hasEffect = (spell: SpellName, stat: Stat) =>
  typeof SPELLS[spell][stat] === 'number' ||
  effectNames(spell, stat).length > 0;

/** The value of a stat, or the sum of the percentages. */
export const totalOf = (spell: SpellName, stat: Stat) => {
  const value = SPELLS[spell][stat];
  return typeof value === 'number'
    ? value
    : Object.values(value).reduce((sum, percentage) => sum + percentage, 0);
};

/** The value of a stat, or the average percentage of the elements or statuses. */
export const powerOf = (spell: SpellName, stat: Stat) =>
  typeof SPELLS[spell][stat] === 'number'
    ? totalOf(spell, stat)
    : Math.round(
        totalOf(spell, stat) / Math.max(1, effectNames(spell, stat).length),
      );

export const isPercentage = (stat: Stat) => groupOfStat(stat) !== 'base';

export const MAX_GRID_ICONS = 6;

/** The columns of the icon grid of a cell: 3 at most, and 2 for 4 icons. */
export const iconColumns = (count: number) =>
  count > MAX_GRID_ICONS ? 1 : count === 4 ? 2 : Math.min(count, 3);
