import { useComputed } from '@preact/signals';
import {
  amountOf,
  type DrawPoint,
  filterPoints,
  POINT_FILTERS,
  type PointFilter,
  stateOfPoint,
  visibilityOf,
} from '@/logic/draw-points';
import { areaOfPoint, byArea } from '@/logic/zones';
import { layout, pointDetail, pointFilter, storyPoint } from '@/state/store';
import { FilterTabs } from './filter-tabs';
import { useMessages } from './messages-context';
import { AreaLabel, PlaceLabel, ZoneThumbnail } from './place-name';
import panelStyles from './place-panel.module.css';
import styles from './places-table.module.css';
import { PointPanel } from './point-panel';
import pageStyles from './table-page.module.css';
import { useRevealLocked } from './use-reveal-locked';
import { Window } from './window';

export function PointListPage() {
  const { pages, zoneTexts } = useMessages();
  return (
    <main class={pageStyles.page} data-details="long">
      <Window title={pages.pointList} class={pageStyles.list}>
        <FilterTabs
          filters={POINT_FILTERS}
          selected={pointFilter}
          names={zoneTexts.pointFilters}
          countOf={(filter) => filterPoints(filter, storyPoint.value).length}
        />
        <PointTable />
      </Window>
      <Window title={zoneTexts.point} class={pageStyles.panel}>
        <PointPanel />
      </Window>
    </main>
  );
}

type PointColumn =
  | 'spell'
  | 'place'
  | 'position'
  | 'visibility'
  | 'amount'
  | 'refill'
  | 'available';

/** Each list shows only the columns that can have different values in it. */
const COLUMNS: Record<PointFilter, PointColumn[]> = {
  all: ['spell', 'place', 'visibility', 'amount', 'refill', 'available'],
  places: ['spell', 'place', 'visibility', 'amount', 'refill', 'available'],
  map: ['spell', 'place', 'position', 'amount', 'refill', 'available'],
  hidden: ['spell', 'place', 'amount', 'refill', 'available'],
  available: ['spell', 'place', 'visibility', 'amount', 'refill'],
};

function PointTable() {
  const { ui, zoneTexts } = useMessages();
  const ref = useRevealLocked<number, HTMLTableElement>(pointDetail);
  const filter = pointFilter.value;
  const columns = COLUMNS[filter];
  const points = filterPoints(filter, storyPoint.value);
  if (!points.length) return <p class="empty">{zoneTexts.noEntries}</p>;
  return (
    <div key={filter} class={styles.scroller} data-scroll="y">
      <table ref={ref} class={`${styles.table} ${styles.pointTable}`}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column === 'spell' ? ui.spell : zoneTexts[column]}
              </th>
            ))}
          </tr>
        </thead>
        {byArea(points, areaOfPoint).map(({ area, entries }) => (
          <tbody key={area}>
            <tr class={styles.area}>
              <th scope="rowgroup" colSpan={columns.length}>
                <AreaLabel area={area} /> <small>{entries.length}</small>
              </th>
            </tr>
            {entries.map((point) => (
              <PointRow key={point.id} point={point} columns={columns} />
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function PointRow({
  point,
  columns,
}: {
  point: DrawPoint;
  columns: PointColumn[];
}) {
  const { spells, zoneTexts } = useMessages();
  const { id, tile, zone } = point;
  const isSelected = useComputed(() => pointDetail.shown.value === id).value;
  const isLocked = useComputed(() => pointDetail.locked.value === id).value;
  const state = stateOfPoint(point, storyPoint.value);
  const visibility = visibilityOf(point);
  return (
    <tr
      data-name={id}
      data-dim={state !== 'now' || undefined}
      data-selected={isSelected || undefined}
      onClick={() => pointDetail.toggleLock(id)}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') pointDetail.preview(id);
      }}
    >
      <th scope="row">
        <button
          type="button"
          aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        >
          {spells[point.spell]}
        </button>
      </th>
      <td class={styles.place}>
        <span>
          <ZoneThumbnail zone={zone} />
          <span>
            <PlaceLabel zone={zone} />
          </span>
        </span>
      </td>
      {columns.includes('position') && tile && (
        <td class={styles.extra}>
          {tile.map((value) => value + 1).join(', ')}
        </td>
      )}
      {columns.includes('visibility') && (
        <td class={styles.visibility}>
          <span>
            <i class={panelStyles.icon} data-icon={visibility} />
            <span>{zoneTexts.visibilities[visibility].name}</span>
          </span>
        </td>
      )}
      <td class={styles.amount}>{amountOf(point)}</td>
      <td class={styles.refill} data-on={point.refills}>
        <i class={panelStyles.icon} data-icon="refill" />
        <span>{point.refills ? zoneTexts.yes : zoneTexts.no}</span>
      </td>
      {columns.includes('available') && (
        <td class={styles.state} data-state={state}>
          {zoneTexts.states[state]}
        </td>
      )}
    </tr>
  );
}
