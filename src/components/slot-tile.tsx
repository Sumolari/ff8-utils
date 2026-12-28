import { fill, slotLabel, slotName } from '@/i18n/format';
import { groupOfStat, type Slot, statOfSlot } from '@/logic/slots';
import { barWidths, relativePower } from '@/logic/spell-bars';
import { hasEffect, powerOf } from '@/logic/spells';
import type { SpellName } from '@/models/spell';
import { isClickOfDrag, startDrag } from '@/state/drag';
import {
  comparedSpell,
  dropTarget,
  held,
  junctions,
  nextJunctions,
  releaseSlot,
  selectedSlot,
  selectSlot,
} from '@/state/store';
import { Bar } from './bar';
import { EffectIcons } from './effect-icons';
import { useFormats, useMessages } from './messages-context';
import styles from './slot-tile.module.css';

interface SlotView {
  /** The spell that gives the value of the tile. */
  spell: SpellName | null;
  /** The difference with the present value, when the tile shows a possible value. */
  change: number | null;
  state: 'empty' | 'filled' | 'compared' | 'unavailable' | 'up' | 'down';
}

const viewOf = (slot: Slot): SlotView => {
  const stat = statOfSlot(slot);
  const current = junctions.value[slot];
  const next = nextJunctions.value[slot];
  const power = (spell?: SpellName) => (spell ? powerOf(spell, stat) : 0);

  const compared = comparedSpell.value;
  if (compared) {
    if (!hasEffect(compared, stat))
      return { spell: null, change: null, state: 'unavailable' };
    const change = power(compared) - power(current);
    return { spell: compared, change, state: 'compared' };
  }
  if (next !== current) {
    const change = power(next) - power(current);
    return { spell: next ?? null, change, state: change >= 0 ? 'up' : 'down' };
  }
  return {
    spell: current ?? null,
    change: null,
    state: current ? 'filled' : 'empty',
  };
};

const markOf = (change: number | null) => {
  if (!change) return null;
  return change > 0 ? '▲' : '▼';
};

export function SlotTile({ slot }: { slot: Slot }) {
  const messages = useMessages();
  const { formatChange, formatPower, formatValue } = useFormats();
  const { spells, ui } = messages;
  const stat = statOfSlot(slot);
  const current = junctions.value[slot];
  const { spell, change, state } = viewOf(slot);
  const isComparison = state === 'compared' || state === 'unavailable';
  const nameSpell = isComparison ? current : (spell ?? undefined);

  const name = nameSpell ? spells[nameSpell] : ui.empty;
  const value = spell
    ? formatValue(spell, stat)
    : change === null
      ? ''
      : formatPower(0, stat);
  const changeText = change === null ? '' : formatChange(change, stat);
  const label = `${slotName(messages, slot)}: ${name} ${value}${changeText && ` (${changeText})`}`;
  const isSelected = !held.value && selectedSlot.value === slot;
  const isUnderDrag = held.value !== null && dropTarget.value === slot;
  const { width, extra } = barWidths(spell, stat);

  return (
    <div class={styles.slot} data-group={groupOfStat(stat)}>
      <button
        type="button"
        class={styles.tile}
        data-slot={slot}
        data-target={slot}
        data-state={state}
        data-direction={change ? (change > 0 ? 'up' : 'down') : undefined}
        aria-label={label.trim()}
        data-over={isUnderDrag || undefined}
        aria-pressed={isSelected}
        style={{
          '--heat':
            state === 'compared' && spell ? relativePower(spell, stat) : 0,
        }}
        onPointerDown={(event) => startDrag(event, current, slot)}
        onClick={() => {
          if (!isClickOfDrag()) selectSlot(slot);
        }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <span class={styles.label}>{slotLabel(messages, slot)}</span>
        <span class={styles.name}>
          {name}
          {isComparison && current && (
            <span class={styles.present}> {formatValue(current, stat)}</span>
          )}
        </span>
        <span class={styles.result}>
          {spell && <EffectIcons spell={spell} stat={stat} variant="slot" />}
          <span class={styles.value}>
            <span class={styles.mark}>{markOf(change)}</span>
            {value}
          </span>
        </span>
        <span class={styles.change}>{changeText}</span>
        <Bar width={width} extra={extra} class={styles.bar} />
      </button>
      {current && !held.value && (
        <RemoveButton
          label={fill(ui.releaseFrom, {
            spell: spells[current],
            slot: slotName(messages, slot),
          })}
          onClick={(event) => {
            const tile =
              event.currentTarget.parentElement?.querySelector('button');
            releaseSlot(slot);
            tile?.focus({ preventScroll: true });
          }}
        />
      )}
    </div>
  );
}

function RemoveButton({
  label,
  onClick,
}: {
  label: string;
  onClick: (event: MouseEvent & { currentTarget: HTMLButtonElement }) => void;
}) {
  return (
    <button
      type="button"
      class={styles.remove}
      aria-label={label}
      title={label}
      onClick={onClick}
    />
  );
}
