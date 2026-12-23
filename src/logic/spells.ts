import magic from '@/data/magic.json';
import type { Element } from '@/models/element';
import type { Spell, SpellName } from '@/models/spell';
import { ALL_STATS, type Stat } from '@/models/stat';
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

const total = (spell: SpellName, stat: Stat) => {
  const value = SPELLS[spell][stat];
  return typeof value === 'number'
    ? value
    : Object.values(value).reduce((sum, percentage) => sum + percentage, 0);
};

/** The value of a stat, or the average percentage of the elements or statuses. */
export const powerOf = (spell: SpellName, stat: Stat) =>
  typeof SPELLS[spell][stat] === 'number'
    ? total(spell, stat)
    : Math.round(
        total(spell, stat) / Math.max(1, effectNames(spell, stat).length),
      );

const byStat = <T>(value: (stat: Stat) => T) =>
  Object.fromEntries(ALL_STATS.map((stat) => [stat, value(stat)])) as Record<
    Stat,
    T
  >;

const MAX_POWER = byStat((stat) =>
  Math.max(...ALL_SPELLS.map((spell) => powerOf(spell, stat))),
);

/** All the spells, the best first. The spells without effect are the last. */
export const RANKING = byStat((stat) =>
  [...ALL_SPELLS].sort(
    (a, b) =>
      Number(hasEffect(b, stat)) - Number(hasEffect(a, stat)) ||
      total(b, stat) - total(a, stat),
  ),
);

export const isPercentage = (stat: Stat) => groupOfStat(stat) !== 'base';

export const formatPower = (power: number, stat: Stat) =>
  isPercentage(stat) ? `${power}%` : String(power);

export const formatValue = (spell: SpellName, stat: Stat) =>
  formatPower(powerOf(spell, stat), stat);

export const formatChange = (change: number, stat: Stat) => {
  const sign = change > 0 ? '+' : change < 0 ? '−' : '';
  return `${sign}${formatPower(Math.abs(change), stat)}`;
};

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

export const MAX_GRID_ICONS = 6;

/** The columns of the icon grid of a cell: 3 at most, and 2 for 4 icons. */
export const iconColumns = (count: number) =>
  count > MAX_GRID_ICONS ? 1 : count === 4 ? 2 : Math.min(count, 3);

export const MAX_ICON_COLUMNS = byStat((stat) =>
  Math.max(
    ...ALL_SPELLS.map((spell) => iconColumns(effectNames(spell, stat).length)),
  ),
);
