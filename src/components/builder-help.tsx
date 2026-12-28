import { type Formats, fill, slotName } from '@/i18n/format';
import type { Messages } from '@/i18n/messages';
import { ALL_SLOTS, statOfSlot } from '@/logic/slots';
import { hasEffect, isPercentage } from '@/logic/spells';
import type { SpellName } from '@/models/spell';
import { ALL_BASE_STATS, ALL_STATS } from '@/models/stat';
import {
  activeSpell,
  comparedSpell,
  dropTarget,
  held,
  junctions,
  nextJunctions,
} from '@/state/store';
import styles from './builder-help.module.css';
import { EffectIcons } from './effect-icons';
import { useFormats, useMessages } from './messages-context';

const HELP = [
  ['computer', 'helpComputer'],
  ['tablet', 'helpTablet'],
  ['phone', 'helpPhone'],
] as const;

/** The styles show only the text of the present layout, also before the code of the page runs. */
const firstHelp = ({ ui }: Messages) =>
  HELP.map(([layout, text]) => (
    <span key={layout} class={styles.first} data-layout={layout}>
      {ui[text]}
    </span>
  ));

const describeChanges = (
  messages: Messages,
  { formatPower, formatValue }: Formats,
) =>
  ALL_SLOTS.filter(
    (slot) => junctions.value[slot] !== nextJunctions.value[slot],
  )
    .map((slot) => {
      const stat = statOfSlot(slot);
      const value = (spell?: SpellName) =>
        spell ? formatValue(spell, stat) : formatPower(0, stat);
      const before = value(junctions.value[slot]);
      const after = value(nextJunctions.value[slot]);
      return `${slotName(messages, slot)} ${before} → ${after}.`;
    })
    .join(' ');

const helpText = (messages: Messages, formats: Formats) => {
  const { spells, stats, ui } = messages;
  const spell = activeSpell.value;
  if (!spell) return firstHelp(messages);

  const name = `${spells[spell]}.`;
  if (comparedSpell.value) {
    if (held.value) return `${name} ${ui.chooseStat}`;
    const values = ALL_BASE_STATS.map(
      (stat) => `${stats[stat].short} ${formats.formatValue(spell, stat)}`,
    );
    return `${name} ${values.join('  ')}`;
  }
  const target = dropTarget.value;
  if (target && target !== 'out' && !hasEffect(spell, statOfSlot(target)))
    return fill(ui.noEffect, {
      spell: spells[spell],
      slot: slotName(messages, target),
    });
  return `${name} ${describeChanges(messages, formats) || ui.noChange}`;
};

export function BuilderHelp() {
  const messages = useMessages();
  const formats = useFormats();
  const spell = activeSpell.value;
  return (
    <div class={styles.help}>
      <p aria-live="polite" class={styles.text}>
        {helpText(messages, formats)}
      </p>
      <div class={styles.effects}>
        {spell &&
          ALL_STATS.filter(
            (stat) => isPercentage(stat) && hasEffect(spell, stat),
          ).map((stat) => (
            <span key={stat}>
              {messages.stats[stat].short} {formats.formatValue(spell, stat)}
              <EffectIcons spell={spell} stat={stat} variant="grid" />
            </span>
          ))}
      </div>
    </div>
  );
}
