import { useComputed } from '@preact/signals';
import { filterGfs, GF_FILTERS, isGfAt } from '@/logic/availability';
import {
  GF_SOURCES,
  type GfName,
  type GfSource,
  type GuardianForce,
  sourcesOfGf,
} from '@/logic/guardian-forces';
import { ElementalStat } from '@/models/stat';
import {
  gfDetail,
  gfFilter,
  isGfHidden,
  layout,
  storyPoint,
} from '@/state/store';
import { GfThumbnail } from './ability-name';
import { EffectIcon } from './effect-icons';
import { FilterTabs } from './filter-tabs';
import styles from './gf-list-page.module.css';
import { GfPanel } from './gf-panel';
import { HoverTip } from './hover-tip';
import { type IconName, ItemIcon } from './item-icon';
import { useMessages } from './messages-context';
import tableStyles from './places-table.module.css';
import { HiddenName } from './secret';
import pageStyles from './table-page.module.css';
import { useRevealLocked } from './use-reveal-locked';
import { Window } from './window';

export function GfListPage() {
  const { gfTexts, pages } = useMessages();
  return (
    <main class={pageStyles.page} data-details="long">
      <Window title={pages.gfList} class={pageStyles.list}>
        <FilterTabs
          filters={GF_FILTERS}
          selected={gfFilter}
          names={gfTexts.gfFilters}
          countOf={(filter) => filterGfs(filter, storyPoint.value).length}
        />
        <GfTable />
      </Window>
      <Window title={gfTexts.gf} class={pageStyles.panel}>
        <GfPanel />
      </Window>
    </main>
  );
}

const COLUMNS = ['element', 'ways', 'available'] as const;
export const GF_SOURCE_ICONS: Record<GfSource, IconName> = {
  gift: 'gift',
  enemy: 'enemy',
  draw: 'point',
  special: 'special',
};

function GfTable() {
  const { gfTexts } = useMessages();
  const ref = useRevealLocked<GfName, HTMLTableElement>(gfDetail);
  const filter = gfFilter.value;
  const entries = filterGfs(filter, storyPoint.value);
  return (
    <div key={filter} class={tableStyles.scroller} data-scroll="y">
      <table ref={ref} class={`${tableStyles.table} ${styles.table}`}>
        <thead>
          <tr>
            <th scope="col">{gfTexts.gf}</th>
            {COLUMNS.map((column) => (
              <th key={column} scope="col">
                {gfTexts.columns[column]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entries.map((gf) => (
            <GfRow key={gf.id} gf={gf} />
          ))}
        </tbody>
      </table>
      {!entries.length && (
        <p role="status" class="empty">
          {gfTexts.noGfs}
        </p>
      )}
    </div>
  );
}

function GfRow({ gf }: { gf: GuardianForce }) {
  const { effects, gfTexts, guardianForces, zoneTexts } = useMessages();
  const { element, id } = gf;
  const isSelected = useComputed(() => gfDetail.shown.value === id).value;
  const isLocked = useComputed(() => gfDetail.locked.value === id).value;
  const isHidden = isGfHidden(id);
  const isAvailable = isGfAt(id, storyPoint.value);
  const sources = sourcesOfGf(gf);
  return (
    <tr
      data-name={id}
      data-dim={!isAvailable || undefined}
      data-selected={isSelected || undefined}
      onClick={() => gfDetail.toggleLock(id)}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') gfDetail.preview(id);
      }}
    >
      <th scope="row">
        <button
          type="button"
          aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        >
          <GfThumbnail name={id} />
          {isHidden ? (
            <HiddenName label={gfTexts.hidden} />
          ) : (
            guardianForces[id]
          )}
        </button>
      </th>
      <td data-column="element">
        {!isHidden && element ? (
          <span>
            <EffectIcon effect={element} stat={ElementalStat.atk} />
            {effects[element]}
          </span>
        ) : (
          '–'
        )}
      </td>
      <td data-column="ways">
        {!isHidden && (
          <span class={styles.ways}>
            {GF_SOURCES.filter((source) => sources.includes(source)).map(
              (source) => (
                <HoverTip key={source} text={gfTexts.sources[source]}>
                  <ItemIcon name={GF_SOURCE_ICONS[source]} />
                </HoverTip>
              ),
            )}
          </span>
        )}
      </td>
      <td data-column="available">
        {zoneTexts.states[isAvailable ? 'now' : 'later']}
      </td>
    </tr>
  );
}
