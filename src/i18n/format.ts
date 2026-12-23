import { groupOfStat, type Slot, slotNumber, statOfSlot } from '@/logic/slots';
import type { Messages } from './messages';
import type { Page } from './routes';

export const pageTitle = ({ pages, site }: Messages, page: Page) =>
  `${pages[page]} – ${site.title}`;

export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, name) => String(values[name]));

const withNumber = (text: string, slot: Slot) =>
  `${text} ${slotNumber(slot)}`.trim();

export const slotName = ({ stats }: Messages, slot: Slot) =>
  withNumber(stats[statOfSlot(slot)].full, slot);

export const slotShortName = ({ stats }: Messages, slot: Slot) =>
  withNumber(stats[statOfSlot(slot)].short, slot);

/** The name of a slot inside the window of its group: "Attack" and not "Elemental Attack". */
export const slotLabel = (messages: Messages, slot: Slot) => {
  const { stats, ui } = messages;
  if (groupOfStat(statOfSlot(slot)) === 'base')
    return stats[statOfSlot(slot)].short;
  return slotNumber(slot) ? withNumber(ui.defense, slot) : ui.attack;
};
