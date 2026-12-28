// See integrations/build-time.ts.
import { ALL_STATS, type Stat } from '@/models/stat';
import {
  ALL_SPELLS,
  effectNames,
  hasEffect,
  iconColumns,
  powerOf,
  totalOf,
} from './spells';

const byStat = <T>(value: (stat: Stat) => T) =>
  Object.fromEntries(ALL_STATS.map((stat) => [stat, value(stat)])) as Record<
    Stat,
    T
  >;

export const MAX_POWER = byStat((stat) =>
  Math.max(...ALL_SPELLS.map((spell) => powerOf(spell, stat))),
);

/** All the spells, the best first. The spells without effect are the last. */
export const RANKING = byStat((stat) =>
  [...ALL_SPELLS].sort(
    (a, b) =>
      Number(hasEffect(b, stat)) - Number(hasEffect(a, stat)) ||
      totalOf(b, stat) - totalOf(a, stat),
  ),
);

export const MAX_ICON_COLUMNS = byStat((stat) =>
  Math.max(
    ...ALL_SPELLS.map((spell) => iconColumns(effectNames(spell, stat).length)),
  ),
);
