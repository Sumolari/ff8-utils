import { fill, slotShortName } from '@/i18n/format';
import { slotOfSpell } from '@/logic/junctions';
import { groupOfStat, type Slot, statOfSlot } from '@/logic/slots';
import { barWidths } from '@/logic/spell-bars';
import { effectNames, hasEffect, isPercentage } from '@/logic/spells';
import { RANKING } from '@/logic/spells.build';
import type { SpellName } from '@/models/spell';
import { isClickOfDrag, startDrag } from '@/state/drag';
import {
  held,
  hold,
  hover,
  isListed,
  isObtainable,
  junctions,
  toggleInSelectedSlot,
} from '@/state/store';
import { Bar } from './bar';
import { EffectIcons } from './effect-icons';
import { useFormats, useMessages } from './messages-context';
import { NoSpells } from './no-spells';
import styles from './spell-cards.module.css';
import { useAlphabeticalSpells } from './use-alphabetical-spells';
import { useGoneHint } from './use-gone-hint';
import { useReveal } from './use-reveal';

/** The spells for the selected slot, the best first, or all the spells, on tablets and phones. */
export function SpellCards({ slot }: { slot: Slot | null }) {
  const ref = useReveal<HTMLDivElement>();
  const alphabetical = useAlphabeticalSpells();
  const stat = slot && statOfSlot(slot);
  const spells = stat
    ? RANKING[stat].filter((spell) => hasEffect(spell, stat))
    : alphabetical;
  return (
    <div ref={ref} class={styles.scroller} data-scroll="y">
      <NoSpells spells={spells} />
      <div class={styles.cards}>
        {spells.filter(isListed).map((spell) => (
          <SpellCard key={spell} spell={spell} slot={slot} />
        ))}
      </div>
    </div>
  );
}

function SpellCard({ spell, slot }: { spell: SpellName; slot: Slot | null }) {
  const messages = useMessages();
  const { formatValue } = useFormats();
  const { spells, ui } = messages;
  const goneHint = useGoneHint();
  const stat = slot && statOfSlot(slot);
  const usedSlot = slotOfSpell(junctions.value, spell);
  const isCurrent = usedSlot === slot;
  const isGone = !isObtainable(spell);
  const otherSlot = isCurrent ? undefined : usedSlot;
  const otherStat = otherSlot && statOfSlot(otherSlot);
  // Two groups of icons do not fit in one line.
  const isTight =
    stat !== null &&
    otherStat !== undefined &&
    otherStat !== stat &&
    isPercentage(stat) &&
    isPercentage(otherStat);
  const count = stat ? effectNames(spell, stat).length : 0;

  return (
    <button
      type="button"
      class={styles.card}
      data-spell={spell}
      data-gone={isGone || undefined}
      title={goneHint(spell)}
      data-current={isCurrent || undefined}
      data-held={held.value === spell || undefined}
      aria-pressed={slot ? isCurrent : held.value === spell}
      onPointerDown={(event) => startDrag(event, spell, null)}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && !held.value)
          hover.value = { spell, target: slot ?? undefined };
      }}
      onPointerLeave={() => {
        hover.value = null;
      }}
      onClick={() => {
        if (isClickOfDrag()) return;
        if (slot) toggleInSelectedSlot(spell);
        else hold(spell);
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span class={styles.name}>{spells[spell]}</span>
      {stat && <span>{formatValue(spell, stat)}</span>}
      <span class={styles.details}>
        {stat && groupOfStat(stat) !== 'base' && otherStat !== stat && (
          <span class={styles.effects}>
            {count > 3 && !isTight ? (
              fill(ui.types, { count })
            ) : (
              <EffectIcons
                spell={spell}
                stat={stat}
                variant={isTight ? 'single' : 'row'}
              />
            )}
          </span>
        )}
        {otherSlot && otherStat && (
          <span class={styles.other}>
            <span>{slotShortName(messages, otherSlot)}</span>
            <EffectIcons
              spell={spell}
              stat={otherStat}
              variant={isTight ? 'single' : 'row'}
            />
            <span>{formatValue(spell, otherStat)}</span>
          </span>
        )}
      </span>
      {stat && <Bar {...barWidths(spell, stat)} class={styles.bar} />}
    </button>
  );
}
