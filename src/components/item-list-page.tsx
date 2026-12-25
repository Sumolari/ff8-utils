import { useComputed } from '@preact/signals';
import { fill } from '@/i18n/format';
import {
  byKind,
  filterItems,
  ITEM_COLUMNS,
  ITEM_FILTERS,
  ITEM_SOURCES,
  type Item,
  itemsAt,
  itemValue,
  sourcesOf,
} from '@/logic/items';
import {
  isItemHidden,
  itemDetail,
  itemFilter,
  itemSort,
  layout,
  storyPoint,
} from '@/state/store';
import { FilterTabs } from './filter-tabs';
import { HoverTip } from './hover-tip';
import { ItemIcon } from './item-icon';
import styles from './item-list-page.module.css';
import { ItemPanel } from './item-panel';
import { useFormats, useMessages } from './messages-context';
import tableStyles from './places-table.module.css';
import { HiddenName } from './secret';
import pageStyles from './table-page.module.css';
import { useRevealLocked } from './use-reveal-locked';
import { Window } from './window';

export function ItemListPage() {
  const { itemTexts, pages } = useMessages();
  return (
    <main class={pageStyles.page} data-details="long">
      <Window title={pages.itemList} class={pageStyles.list}>
        <FilterTabs
          filters={ITEM_FILTERS}
          selected={itemFilter}
          names={itemTexts.filters}
          countOf={(filter) => filterItems(filter, storyPoint.value).length}
        />
        <ItemTable />
      </Window>
      <Window title={itemTexts.item} class={pageStyles.panel}>
        <ItemPanel />
      </Window>
    </main>
  );
}

const COLUMN_COUNT = ITEM_COLUMNS.length + 2;

/** The items are in groups, or in the order of a price. */
function ItemTable() {
  const { itemTexts } = useMessages();
  const ref = useRevealLocked<number, HTMLTableElement>(itemDetail);
  const filter = itemFilter.value;
  const sorted = itemSort.sorted.value;
  const items = filterItems(filter, storyPoint.value);
  const available = itemsAt(storyPoint.value);
  const groups = sorted
    ? [
        {
          kind: null,
          entries: items.toSorted(
            (a, b) => itemValue(b, sorted) - itemValue(a, sorted),
          ),
        },
      ]
    : byKind(items);
  return (
    <div key={filter} class={tableStyles.scroller} data-scroll="y">
      <table ref={ref} class={`${tableStyles.table} ${styles.table}`}>
        <thead>
          <tr>
            <th scope="col">{itemTexts.item}</th>
            {ITEM_COLUMNS.map((column) => (
              <th
                key={column}
                scope="col"
                data-sorted={sorted === column || undefined}
                aria-sort={sorted === column ? 'descending' : undefined}
              >
                <button
                  type="button"
                  title={itemTexts.sortBy[column]}
                  onClick={() => itemSort.toggle(column)}
                >
                  {itemTexts.columns[column]}
                </button>
              </th>
            ))}
            <th scope="col">{itemTexts.ways}</th>
          </tr>
        </thead>
        {groups.map(({ kind, entries }) => (
          <tbody key={kind ?? 'all'}>
            {kind && (
              <tr class={tableStyles.area}>
                <th scope="rowgroup" colSpan={COLUMN_COUNT}>
                  {itemTexts.kinds[kind]} <small>{entries.length}</small>
                </th>
              </tr>
            )}
            {[
              ...entries.filter(({ id }) => !isItemHidden(id)),
              ...entries.filter(({ id }) => isItemHidden(id)),
            ].map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                isAvailable={available.has(item.id)}
              />
            ))}
          </tbody>
        ))}
      </table>
      {!items.length && (
        <p role="status" class="empty">
          {itemTexts.noEntries}
        </p>
      )}
    </div>
  );
}

interface RowProps {
  item: Item;
  isAvailable: boolean;
}

function ItemRow({ item, isAvailable }: RowProps) {
  const { itemDescriptions, items, itemTexts, zoneTexts } = useMessages();
  const { formatNumber } = useFormats();
  const { id, kind } = item;
  const isSelected = useComputed(() => itemDetail.shown.value === id).value;
  const isLocked = useComputed(() => itemDetail.locked.value === id).value;
  const isHidden = isItemHidden(id);
  const sources = sourcesOf(id);
  return (
    <tr
      data-name={id}
      data-dim={!isAvailable || undefined}
      data-selected={isSelected || undefined}
      onClick={() => itemDetail.toggleLock(id)}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') itemDetail.preview(id);
      }}
    >
      <th scope="row">
        <button
          type="button"
          aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        >
          <ItemIcon name={kind} />
          <span class={styles.name}>
            {isHidden ? (
              <HiddenName label={itemTexts.hidden.item} />
            ) : (
              (items as Record<string, string>)[id]
            )}
            <small>
              {isHidden
                ? zoneTexts.states.later
                : (itemDescriptions as Record<string, string>)[id]}
            </small>
          </span>
        </button>
      </th>
      {ITEM_COLUMNS.map((column) => {
        const value = isHidden ? 0 : itemValue(item, column);
        return (
          <td key={column} data-column={column}>
            {value ? fill(itemTexts.gil, { amount: formatNumber(value) }) : '–'}
          </td>
        );
      })}
      <td data-column="ways">
        {!isHidden && (
          <span class={styles.ways}>
            {ITEM_SOURCES.map((source) =>
              sources.includes(source) ? (
                <HoverTip key={source} text={itemTexts.sources[source]}>
                  <ItemIcon name={source} />
                </HoverTip>
              ) : (
                <i key={source} />
              ),
            )}
          </span>
        )}
      </td>
    </tr>
  );
}
