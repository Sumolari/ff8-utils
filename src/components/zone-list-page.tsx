import { useComputed } from '@preact/signals';
import {
  byArea,
  filterZones,
  stateOfZone,
  ZONE_COLUMN_NAMES,
  ZONE_FILTERS,
  type Zone,
  zoneCount,
} from '@/logic/zones';
import {
  isZoneHidden,
  layout,
  storyPoint,
  zoneDetail,
  zoneFilter,
} from '@/state/store';
import { FilterTabs } from './filter-tabs';
import { useMessages } from './messages-context';
import { AreaLabel, PlaceLabel, ZoneThumbnail } from './place-name';
import styles from './places-table.module.css';
import pageStyles from './table-page.module.css';
import { useRevealLocked } from './use-reveal-locked';
import { Window } from './window';
import { ZonePanel } from './zone-panel';

export function ZoneListPage() {
  const { pages, zoneTexts } = useMessages();
  return (
    <main class={pageStyles.page} data-details="long">
      <Window title={pages.zoneList} class={pageStyles.list}>
        <FilterTabs
          filters={ZONE_FILTERS}
          selected={zoneFilter}
          names={zoneTexts.zoneFilters}
          countOf={(filter) => filterZones(filter).length}
        />
        <ZoneTable />
      </Window>
      <Window title={zoneTexts.zone} class={pageStyles.panel}>
        <ZonePanel />
      </Window>
    </main>
  );
}

function ZoneTable() {
  const { zoneTexts } = useMessages();
  const ref = useRevealLocked<number, HTMLTableElement>(zoneDetail);
  const filter = zoneFilter.value;
  return (
    <div key={filter} class={styles.scroller} data-scroll="y">
      <table ref={ref} class={`${styles.table} ${styles.zoneTable}`}>
        <thead>
          <tr>
            <th scope="col">{zoneTexts.zone}</th>
            {ZONE_COLUMN_NAMES.map((column) => (
              <th key={column} scope="col">
                {zoneTexts.columns[column]}
              </th>
            ))}
          </tr>
        </thead>
        {byArea(filterZones(filter), ({ area }) => area).map(
          ({ area, entries }) => (
            <tbody key={area}>
              <tr class={styles.area}>
                <th scope="rowgroup" colSpan={ZONE_COLUMN_NAMES.length + 1}>
                  <AreaLabel area={area} /> <small>{entries.length}</small>
                </th>
              </tr>
              {entries.map((zone) => (
                <ZoneRow key={zone.id} zone={zone} />
              ))}
            </tbody>
          ),
        )}
      </table>
    </div>
  );
}

const MOST_COUNTS = 2;

function ZoneRow({ zone }: { zone: Zone }) {
  const { zoneTexts } = useMessages();
  const { cells, id } = zone;
  const isSelected = useComputed(() => zoneDetail.shown.value === id).value;
  const isLocked = useComputed(() => zoneDetail.locked.value === id).value;
  const isNow = stateOfZone(zone, storyPoint.value) === 'now';
  const isHidden = isZoneHidden(id);
  /** The phone has space for two of the numbers. */
  const inShort = ZONE_COLUMN_NAMES.filter((column) =>
    zoneCount(zone, column),
  ).slice(0, MOST_COUNTS);
  return (
    <tr
      data-name={id}
      data-dim={!isNow || undefined}
      data-selected={isSelected || undefined}
      onClick={() => zoneDetail.toggleLock(id)}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') zoneDetail.preview(id);
      }}
    >
      <th scope="row">
        <button
          type="button"
          aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        >
          <ZoneThumbnail zone={id} />
          <span class={styles.zoneName}>
            <PlaceLabel zone={id} isShort />
            <small aria-hidden="true">
              {cells ? zoneTexts.zoneFilters.map : zoneTexts.place}
            </small>
          </span>
        </button>
      </th>
      {ZONE_COLUMN_NAMES.map((column) => {
        const count = isHidden ? 0 : zoneCount(zone, column);
        return (
          <td
            key={column}
            data-none={!count || undefined}
            data-short={(!isHidden && inShort.includes(column)) || undefined}
          >
            {count || '–'}
            <small aria-hidden="true"> {zoneTexts.shortColumns[column]}</small>
          </td>
        );
      })}
    </tr>
  );
}
