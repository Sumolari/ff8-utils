import { HIGHEST_LEVEL } from '@/logic/levels';
import { groupOfStat, type Slot, slotNumber, statOfSlot } from '@/logic/slots';
import { isPercentage, powerOf } from '@/logic/spells';
import type { SpellName } from '@/models/spell';
import { ElementalStat, type Stat, StatusStat } from '@/models/stat';
import type { Messages } from './messages';
import type { Language, Page } from './routes';

export const pageTitle = ({ pages, site }: Messages, page: Page) =>
  `${pages[page]} – ${site.title}`;

export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, name) => String(values[name]));

const createFormats = (language: Language) => {
  /** Spanish does not usually group the numbers with four digits. */
  const numbers = new Intl.NumberFormat(language, { useGrouping: 'always' });
  const formatNumber = (value: number) => numbers.format(value);
  const formatPower = (power: number, stat: Stat) =>
    isPercentage(stat) ? `${power}%` : formatNumber(power);
  const formatValue = (spell: SpellName, stat: Stat) =>
    formatPower(powerOf(spell, stat), stat);
  const formatChange = (change: number, stat: Stat) => {
    const sign = change > 0 ? '+' : change < 0 ? '−' : '';
    return `${sign}${formatPower(Math.abs(change), stat)}`;
  };
  const options = new Intl.ListFormat(language, { type: 'disjunction' });
  const formatOptions = (values: number[]) =>
    options.format(values.map(formatNumber));
  const separator = language === 'ja' ? '、' : ', ';
  const formatList = (values: (string | number)[]) => values.join(separator);
  const formatSentences = (texts: string[]) =>
    texts.join(language === 'ja' ? '。' : '. ');
  return {
    formatNumber,
    formatPower,
    formatValue,
    formatChange,
    formatOptions,
    formatList,
    formatSentences,
    separator,
  };
};

export type Formats = ReturnType<typeof createFormats>;
/** The browser needs some time to create these objects, so each language waits for its first use. */
const oncePerLanguage = <T>(create: (language: Language) => T) => {
  const created = new Map<Language, T>();
  return (language: Language) => {
    const found = created.get(language) ?? create(language);
    created.set(language, found);
    return found;
  };
};
export const formatsOf = oncePerLanguage(createFormats);
/** The order of the names in a language. */
export const collatorOf = oncePerLanguage(
  (language) => new Intl.Collator(language),
);

/** The levels without a word, for example "20–29" or "30+". */
export const shortRangeText = (from: number, to: number) => {
  if (from === to) return String(from);
  return to === HIGHEST_LEVEL ? `${from}+` : `${from}–${to}`;
};

export const rangeText = ({ ui }: Messages, from: number, to: number) => {
  if (from === to) return fill(ui.atLevel, { level: from });
  return to === HIGHEST_LEVEL
    ? fill(ui.fromLevel, { from })
    : fill(ui.levels, { from, to });
};

/** A noun of German has a capital letter also inside a sentence. */
export const inSentence = (language: Language, text: string) =>
  language === 'de' ? text : text.toLowerCase();

/** The value of an element or status. A defense above its limit has a name in the game. */
export const effectText = ({ ui }: Messages, stat: Stat, power: number) => {
  if (stat === ElementalStat.def && power > 100)
    return `${ui.absorb} ${power - 100}%`;
  if (stat === StatusStat.def && power >= 100) return ui.immune;
  return `${power}%`;
};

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
