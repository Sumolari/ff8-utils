import type magic from '@/data/magic.json';
import type { Element } from './element';
import type { BaseStat, ElementalStat, StatusStat } from './stat';
import type { Status } from './status';

export type SpellName = keyof typeof magic;
export type Spell = Record<BaseStat, number> &
  Record<ElementalStat, Partial<Record<Element, number>>> &
  Record<StatusStat, Partial<Record<Status, number>>>;
