import { useComputed } from '@preact/signals';
import { slotOfSpell, type Target } from '@/logic/junctions';
import { groupOfStat, type Slot, statOfSlot } from '@/logic/slots';
import { barWidths, relativePower } from '@/logic/spell-bars';
import { effectNames, hasEffect } from '@/logic/spells';
import { RANKING } from '@/logic/spells.build';
import type { SpellName } from '@/models/spell';
import { ALL_STATS, type Stat } from '@/models/stat';
import { startDrag } from '@/state/drag';
import {
  activeSpell,
  held,
  hover,
  isListed,
  isObtainable,
  junctionFromTable,
  junctions,
  markedPlace,
  powerView,
  selectedSlot,
  selectSlot,
  slotForStat,
} from '@/state/store';
import { Bar } from './bar';
import { EffectIcons } from './effect-icons';
import { useFormats, useMessages } from './messages-context';
import { NoSpells } from './no-spells';
import power from './power.module.css';
import styles from './spell-matrix.module.css';
import { useAlphabeticalSpells } from './use-alphabetical-spells';
import { useGoneHint } from './use-gone-hint';
import { useReveal } from './use-reveal';

let lastClick = { x: -1, y: -1 };

const isAtLastClick = ({ clientX, clientY }: PointerEvent) =>
  Math.abs(clientX - lastClick.x) < 1 && Math.abs(clientY - lastClick.y) < 1;

/** A click sorts the rows again: the row that comes under the pointer waits for a movement. */
const hoverWithMouse = (
  spell: SpellName,
  stat?: Stat,
  target?: () => Target,
) => {
  const update = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || held.value || isAtLastClick(event))
      return;
    if (hover.value?.spell !== spell || hover.value.stat !== stat)
      hover.value = { spell, stat, target: target?.() };
  };
  return { onPointerEnter: update, onPointerMove: update };
};

/** All the values of all the spells, for the computer. */
export function SpellMatrix({ slot }: { slot: Slot | null }) {
  const { stats, ui } = useMessages();
  const ref = useReveal<HTMLDivElement>();
  const alphabetical = useAlphabeticalSpells();
  const selectedStat = slot && statOfSlot(slot);
  const order = selectedStat ? RANKING[selectedStat] : alphabetical;

  const selectStat = (stat: Stat) => {
    if (slot && stat === selectedStat) selectSlot(slot);
    else selectedSlot.value = slotForStat(stat);
  };

  return (
    <div
      ref={ref}
      class={styles.scroller}
      data-scroll="y"
      onPointerLeave={({ pointerType }) => {
        if (pointerType === 'mouse' && !held.value) hover.value = null;
      }}
    >
      <NoSpells spells={order} />
      <table class={styles.table}>
        <thead>
          <tr>
            <th scope="col" class={styles.corner}>
              {ui.spell}
            </th>
            {ALL_STATS.map((stat) => (
              <th
                key={stat}
                scope="col"
                aria-sort={stat === selectedStat ? 'descending' : undefined}
                data-selected={stat === selectedStat || undefined}
                data-group={groupOfStat(stat)}
              >
                <button
                  type="button"
                  title={stats[stat].full}
                  onClick={() => selectStat(stat)}
                >
                  {stats[stat].short}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {order.filter(isListed).map((spell) => (
            <MatrixRow
              key={spell}
              spell={spell}
              slot={slot}
              selectedStat={selectedStat}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface RowProps {
  spell: SpellName;
  slot: Slot | null;
  selectedStat: Stat | null;
}

function MatrixRow({ spell, slot, selectedStat }: RowProps) {
  const { spells, stats } = useMessages();
  const goneHint = useGoneHint();
  const { formatValue } = useFormats();
  // The row renders again only when its own part of these values changes.
  const isActive = useComputed(() => activeSpell.value === spell).value;
  const usedSlot = useComputed(() => slotOfSpell(junctions.value, spell)).value;
  const hoverStat = useComputed(() =>
    hover.value?.spell === spell ? hover.value.stat : undefined,
  ).value;
  const isGone = useComputed(() => !isObtainable(spell)).value;
  const isCurrent = usedSlot === slot;

  return (
    <tr
      data-current={isCurrent || undefined}
      data-gone={isGone || undefined}
      data-in-other-slot={(usedSlot && !isCurrent) || undefined}
      data-active={isActive || undefined}
    >
      <th
        scope="row"
        title={goneHint(spell)}
        onPointerDown={(event) => startDrag(event, spell, null)}
        {...hoverWithMouse(spell)}
      >
        {spells[spell]}
      </th>
      {ALL_STATS.map((stat) => {
        const isUsed = usedSlot !== undefined && statOfSlot(usedSlot) === stat;
        const removes = isUsed && (stat !== selectedStat || isCurrent);
        const target = () => (removes ? 'out' : slotForStat(stat));
        const value = formatValue(spell, stat);
        const count = effectNames(spell, stat).length;
        const countText = count > 1 ? `×${count} ` : '';
        return (
          <td
            key={stat}
            class={power.cell}
            data-place={markedPlace(spell, stat)}
            data-selected={stat === selectedStat || undefined}
            data-used={isUsed || undefined}
            data-hover={hoverStat === stat || undefined}
            style={
              stat === selectedStat
                ? { '--heat': (relativePower(spell, stat) ** 2).toFixed(2) }
                : undefined
            }
          >
            {hasEffect(spell, stat) && (
              <button
                type="button"
                aria-label={`${spells[spell]}, ${stats[stat].full}: ${countText}${value}`}
                aria-pressed={isUsed}
                {...hoverWithMouse(spell, stat, target)}
                onClick={({ clientX: x, clientY: y }) => {
                  lastClick = { x, y };
                  junctionFromTable(spell, target());
                }}
              >
                <EffectIcons spell={spell} stat={stat} variant="grid" />{' '}
                <span class={styles.value}>{value}</span>
                {powerView.value === 'line' && (
                  <Bar {...barWidths(spell, stat)} class={power.line} />
                )}
              </button>
            )}
          </td>
        );
      })}
    </tr>
  );
}
