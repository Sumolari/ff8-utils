import { useComputed } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { slotShortName } from '@/i18n/format';
import { slotOfSpell, statOfSpell } from '@/logic/junctions';
import { groupOfStat, type StatGroup, statOfSlot } from '@/logic/slots';
import {
  barWidths,
  formatChange,
  formatValue,
  hasEffect,
  isPercentage,
  MAX_ICON_COLUMNS,
  powerOf,
  RANKING,
} from '@/logic/spells';
import type { SpellName } from '@/models/spell';
import { ALL_STATS, BaseStat, ElementalStat, StatusStat } from '@/models/stat';
import {
  detailSpell,
  isVisible,
  junctions,
  layout,
  lockedSpell,
  previewDetail,
  showStat,
  sort,
  sortBy,
  statGroup,
  toggleLock,
} from '@/state/store';
import styles from './all-page.module.css';
import { Bar } from './bar';
import { EffectIcons } from './effect-icons';
import { useMessages } from './messages-context';
import { NoSpells } from './no-spells';
import { SpellPanel } from './spell-panel';
import { Window } from './window';

const GROUPS: ReadonlyArray<{
  group: StatGroup;
  text: 'stats' | 'elements' | 'status';
  stat: BaseStat | ElementalStat | StatusStat;
}> = [
  { group: 'base', text: 'stats', stat: BaseStat.hp },
  { group: 'elements', text: 'elements', stat: ElementalStat.atk },
  { group: 'status', text: 'status', stat: StatusStat.atk },
];

const sortedSpells = () => {
  const { stat, descending } = sort.value;
  const spells = RANKING[stat].filter(isVisible);
  const useful = spells.filter((spell) => hasEffect(spell, stat));
  const useless = spells.filter((spell) => !hasEffect(spell, stat));
  return [...(descending ? useful : useful.reverse()), ...useless];
};

export function AllPage() {
  const { pages, ui } = useMessages();
  return (
    <main class={styles.page}>
      <Window title={pages.all} class={styles.list}>
        <div class={styles.groups}>
          {GROUPS.map(({ group, text, stat }) => (
            <button
              key={group}
              type="button"
              aria-pressed={statGroup.value === group}
              onClick={() => showStat(stat)}
            >
              {ui[text]}
            </button>
          ))}
        </div>
        <SpellTable />
      </Window>
      <Window title={ui.spell} class={styles.panel}>
        <SpellPanel />
      </Window>
    </main>
  );
}

function SpellTable() {
  const { ui } = useMessages();
  const { stat } = sort.value;
  return (
    <div class={styles.scroller} data-scroll="y">
      <NoSpells />
      <table
        class={styles.table}
        data-shown-group={statGroup.value}
        style={{ '--icon-columns': MAX_ICON_COLUMNS[stat] }}
      >
        <thead>
          <ColumnHeaders spellTitle={ui.spell} />
        </thead>
        <tbody>
          {sortedSpells().map((spell) => (
            <SpellRow key={spell} spell={spell} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ColumnHeaders({ spellTitle }: { spellTitle: string }) {
  const { stats } = useMessages();
  const { stat: sorted, descending } = sort.value;
  const ref = useRef<HTMLTableRowElement>(null);

  // On the phone, the headers are a line that scrolls.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new column can be out of view.
  useEffect(() => {
    const row = ref.current;
    const header = row?.querySelector<HTMLElement>('[data-sorted]');
    if (!row || !header || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft =
      header.offsetLeft - (row.clientWidth - header.offsetWidth) / 2;
  }, [sorted]);

  return (
    <tr ref={ref} data-scroll="x">
      <th scope="col" class={styles.corner}>
        {spellTitle}
      </th>
      {ALL_STATS.map((stat) => {
        const isSorted = stat === sorted;
        return (
          <th
            key={stat}
            scope="col"
            data-group={groupOfStat(stat)}
            data-sorted={isSorted || undefined}
            aria-sort={
              isSorted ? (descending ? 'descending' : 'ascending') : undefined
            }
          >
            <button
              type="button"
              title={stats[stat].full}
              onClick={() => sortBy(stat)}
            >
              {stats[stat].short}{' '}
              <span aria-hidden="true" class={styles.arrow}>
                {isSorted && (descending ? '▼' : '▲')}
              </span>
            </button>
          </th>
        );
      })}
    </tr>
  );
}

function SpellRow({ spell }: { spell: SpellName }) {
  const { spells } = useMessages();
  const sorted = sort.value.stat;
  const isSelected = useComputed(() => detailSpell.value === spell).value;
  const isLocked = useComputed(() => lockedSpell.value === spell).value;
  const usedStat = useComputed(() => statOfSpell(junctions.value, spell)).value;
  return (
    <tr
      data-selected={isSelected || undefined}
      onClick={() => toggleLock(spell)}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') previewDetail(spell);
      }}
    >
      <th scope="row">
        <button
          type="button"
          aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        >
          {spells[spell]}
          <Impact spell={spell} />
        </button>
      </th>
      {ALL_STATS.map((stat) => (
        <td
          key={stat}
          data-group={groupOfStat(stat)}
          data-sorted={stat === sorted || undefined}
          data-junctioned={stat === usedStat || undefined}
          data-none={!hasEffect(spell, stat) || undefined}
        >
          <span class={styles.cell}>
            <EffectIcons spell={spell} stat={stat} variant="grid" />
            <span class={styles.value}>
              {hasEffect(spell, stat) ? formatValue(spell, stat) : '–'}
            </span>
          </span>
          <Bar {...barWidths(spell, stat)} class={styles.bar} />
        </td>
      ))}
    </tr>
  );
}

/** What the spell gives in the slot that uses it, on the phone. */
function Impact({ spell }: { spell: SpellName }) {
  const messages = useMessages();
  const slot = useComputed(() => slotOfSpell(junctions.value, spell)).value;
  if (!slot) return null;
  const stat = statOfSlot(slot);
  return (
    <span class={styles.impact}>
      {slotShortName(messages, slot)}{' '}
      {isPercentage(stat) ? (
        <>
          <EffectIcons spell={spell} stat={stat} variant="row" />{' '}
          {formatValue(spell, stat)}
        </>
      ) : (
        <span class={styles.increase}>
          {formatChange(powerOf(spell, stat), stat)}
        </span>
      )}
    </span>
  );
}
