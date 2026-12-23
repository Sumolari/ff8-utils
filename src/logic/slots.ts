import {
  ALL_BASE_STATS,
  type BaseStat,
  ElementalStat,
  type Stat,
  StatusStat,
} from '@/models/stat';

export const ELEMENT_DEFENSE_SLOTS = [
  'elemDef1',
  'elemDef2',
  'elemDef3',
  'elemDef4',
] as const;
export const STATUS_DEFENSE_SLOTS = [
  'stDef1',
  'stDef2',
  'stDef3',
  'stDef4',
] as const;

export type Slot =
  | `${BaseStat}`
  | `${ElementalStat.atk}`
  | `${StatusStat.atk}`
  | (typeof ELEMENT_DEFENSE_SLOTS)[number]
  | (typeof STATUS_DEFENSE_SLOTS)[number];

export const STAT_SLOTS: readonly Slot[] = ALL_BASE_STATS;
export const ELEMENT_SLOTS: readonly Slot[] = [
  ElementalStat.atk,
  ...ELEMENT_DEFENSE_SLOTS,
];
export const STATUS_SLOTS: readonly Slot[] = [
  StatusStat.atk,
  ...STATUS_DEFENSE_SLOTS,
];
export const ALL_SLOTS: readonly Slot[] = [
  ...STAT_SLOTS,
  ...ELEMENT_SLOTS,
  ...STATUS_SLOTS,
];

/** The number of a defense slot (1 to 4), or an empty string for the other slots. */
export const slotNumber = (slot: Slot) => /Def(\d)$/.exec(slot)?.[1] ?? '';

export const statOfSlot = (slot: Slot) => slot.replace(/\d$/, '') as Stat;

export const slotsOfStat = (stat: Stat) =>
  ALL_SLOTS.filter((slot) => statOfSlot(slot) === stat);

export type StatGroup = 'base' | 'elements' | 'status';

export const groupOfStat = (stat: Stat): StatGroup => {
  if (stat === ElementalStat.atk || stat === ElementalStat.def)
    return 'elements';
  if (stat === StatusStat.atk || stat === StatusStat.def) return 'status';
  return 'base';
};

export type BuilderTab = 'spells' | 'defenses' | 'attacks';

/** The tab of the phone that shows what a spell in this slot changes. */
export const tabOfSlot = (slot: Slot): BuilderTab => {
  if (groupOfStat(statOfSlot(slot)) === 'base') return 'spells';
  return slotNumber(slot) ? 'defenses' : 'attacks';
};
