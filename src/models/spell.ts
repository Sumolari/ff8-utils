import type magic from '../../data/magic.json';
import type { Element } from './element';
import type { BaseStat, ElementalStat, Stat, StatusStat } from './stat';
import type { Status } from './status';

export type SpellName = keyof typeof magic;
export type Spell = Record<BaseStat, number> &
  Record<ElementalStat, Partial<Record<Element, number>>> &
  Record<StatusStat, Partial<Record<Status, number>>>;

export const isJunctionableToStat = ({
  spell,
  stat,
}: {
  spell: Spell;
  stat: Stat;
}): boolean =>
  typeof spell[stat] === 'number'
    ? true
    : Object.values(spell[stat]).length > 0;
