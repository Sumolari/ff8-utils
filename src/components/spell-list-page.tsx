import { useComputed } from '@preact/signals';
import { fill, slotShortName } from '@/i18n/format';
import { slotOfSpell, statOfSpell } from '@/logic/junctions';
import { groupOfStat, statOfSlot } from '@/logic/slots';
import { barWidths, relativePower } from '@/logic/spell-bars';
import { SPELL_SOURCES, sourcesOfSpell } from '@/logic/spell-sources';
import { hasEffect, isPercentage, powerOf } from '@/logic/spells';
import { MAX_ICON_COLUMNS, RANKING } from '@/logic/spells.build';
import type { SpellName } from '@/models/spell';
import { ALL_STATS } from '@/models/stat';
import {
  isListed,
  isObtainable,
  isSourceAvailable,
  junctions,
  layout,
  markedPlace,
  powerView,
  showGroup,
  showSource,
  spellDetail,
  spellSort,
} from '@/state/store';
import { Bar } from './bar';
import { ColumnHeaders } from './column-headers';
import { EffectIcons } from './effect-icons';
import { HoverTip } from './hover-tip';
import { ItemIcon } from './item-icon';
import { useFormats, useMessages } from './messages-context';
import { NoSpells } from './no-spells';
import power from './power.module.css';
import { SpellFilterBar } from './spell-filter-bar';
import { SpellPanel } from './spell-panel';
import styles from './table-page.module.css';
import { useAlphabeticalSpells } from './use-alphabetical-spells';
import { useGoneHint } from './use-gone-hint';
import { useRevealLocked } from './use-reveal-locked';
import { Window } from './window';

const GROUPS = [
  { group: 'base', text: 'stats' },
  { group: 'elements', text: 'elements' },
  { group: 'status', text: 'status' },
] as const;

export function SpellListPage() {
  const { pages, ui } = useMessages();
  return (
    <main class={styles.page} data-table="wide" data-filter>
      <Window title={pages.spellList} class={styles.list}>
        <SpellFilterBar hasTable />
        <div class={styles.groups}>
          {GROUPS.map(({ group, text }) => (
            <button
              key={group}
              type="button"
              aria-pressed={groupOfStat(spellSort.shown.value) === group}
              onClick={() => showGroup(group)}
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
  const { stats, ui } = useMessages();
  const alphabetical = useAlphabeticalSpells();
  const ref = useRevealLocked(spellDetail);
  const sorted = spellSort.sorted.value;
  const shown = spellSort.shown.value;
  const order = sorted ? RANKING[sorted] : alphabetical;
  const columns = ALL_STATS.map((name) => ({
    name,
    group: groupOfStat(name),
    ...stats[name],
  }));
  return (
    <div class={styles.scroller} data-scroll="y">
      <NoSpells spells={order} />
      <table
        class={styles.table}
        data-shown-group={groupOfStat(shown)}
        data-sources
        data-power={powerView.value}
        style={{ '--icon-columns': MAX_ICON_COLUMNS[shown] }}
      >
        <thead>
          <ColumnHeaders title={ui.spell} columns={columns} sort={spellSort}>
            <th scope="col" class={styles.sources}>
              {ui.sources}
            </th>
          </ColumnHeaders>
        </thead>
        <tbody ref={ref}>
          {order.filter(isListed).map((spell) => (
            <SpellRow key={spell} spell={spell} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SpellRow({ spell }: { spell: SpellName }) {
  const { spells } = useMessages();
  const goneHint = useGoneHint();
  const { formatValue } = useFormats();
  const sorted = spellSort.sorted.value;
  const isSelected = useComputed(() => spellDetail.shown.value === spell).value;
  const isLocked = useComputed(() => spellDetail.locked.value === spell).value;
  const usedStat = useComputed(() => statOfSpell(junctions.value, spell)).value;
  const isGone = useComputed(() => !isObtainable(spell)).value;
  return (
    <tr
      data-name={spell}
      data-gone={isGone || undefined}
      data-selected={isSelected || undefined}
      data-current={usedStat === sorted || undefined}
      data-in-other-slot={(usedStat && usedStat !== sorted) || undefined}
      onClick={() => spellDetail.toggleLock(spell)}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') spellDetail.preview(spell);
      }}
    >
      <th scope="row">
        <button
          type="button"
          title={goneHint(spell)}
          aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        >
          {spells[spell]}
          <Impact spell={spell} />
        </button>
      </th>
      {ALL_STATS.map((stat) => (
        <td
          key={stat}
          class={power.cell}
          data-place={markedPlace(spell, stat)}
          data-group={groupOfStat(stat)}
          data-shown={stat === spellSort.shown.value || undefined}
          data-sorted={stat === sorted || undefined}
          data-junctioned={stat === usedStat || undefined}
          data-none={!hasEffect(spell, stat) || undefined}
          style={
            stat === sorted
              ? { '--heat': (relativePower(spell, stat) ** 2).toFixed(2) }
              : undefined
          }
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
      <td class={styles.sources}>
        <Sources spell={spell} />
      </td>
    </tr>
  );
}

/** The ways to get the spell. The ones that are not possible at this point of the story are dim. */
function Sources({ spell }: { spell: SpellName }) {
  const { ui } = useMessages();
  const sources = sourcesOfSpell(spell);
  return (
    <span class={styles.ways}>
      {SPELL_SOURCES.map((source) => {
        if (!sources.includes(source)) return <i key={source} />;
        const isAvailable = isSourceAvailable(spell, source);
        const name = ui.sourceNames[source];
        return (
          <button
            key={source}
            type="button"
            // The keyboard goes to the details, so a long list has few stops.
            tabIndex={-1}
            onClick={(event) => {
              event.stopPropagation();
              showSource(spell, source);
            }}
          >
            <HoverTip
              text={
                isAvailable ? name : fill(ui.sourceNotNow, { source: name })
              }
              class={isAvailable ? undefined : styles.dimWay}
            >
              <ItemIcon name={source} />
            </HoverTip>
          </button>
        );
      })}
    </span>
  );
}

/** What the spell gives in the slot that uses it, on the phone. */
function Impact({ spell }: { spell: SpellName }) {
  const messages = useMessages();
  const { formatChange, formatValue } = useFormats();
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
