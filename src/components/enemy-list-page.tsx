import { useComputed } from '@preact/signals';
import {
  columnValue,
  ENEMY_COLUMNS,
  type EnemyColumn,
  type EnemyName,
  isPresent,
} from '@/logic/enemies';
import { relativeValue } from '@/logic/enemy-bars';
import { BaseStat } from '@/models/stat';
import {
  availableEnemies,
  ENEMY_FILTERS,
  enemyDetail,
  enemyFilter,
  enemySort,
  filterEnemies,
  highestLevel,
  layout,
  situation,
} from '@/state/store';
import { Bar } from './bar';
import { ColumnHeaders } from './column-headers';
import { EncounterIcon } from './encounter-icon';
import { EnemyPanel } from './enemy-panel';
import { EnemyThumbnail } from './enemy-thumbnail';
import { FilterTabs } from './filter-tabs';
import { useFormats, useMessages } from './messages-context';
import styles from './table-page.module.css';
import { useAlphabetical } from './use-alphabetical';
import { useRevealLocked } from './use-reveal-locked';
import { Window } from './window';

export function EnemyListPage() {
  const { enemyFilters, pages, ui } = useMessages();
  return (
    <main class={styles.page} data-details="long" data-filter>
      <Window title={pages.enemyList} class={styles.list}>
        <FilterTabs
          filters={ENEMY_FILTERS}
          selected={enemyFilter}
          names={enemyFilters}
          countOf={(filter) => filterEnemies(filter).length}
        />
        <EnemyTable />
      </Window>
      <Window title={ui.enemy} class={styles.panel}>
        <EnemyPanel />
      </Window>
    </main>
  );
}

const highestValue = (enemy: EnemyName, column: EnemyColumn) =>
  columnValue(enemy, column, highestLevel(enemy));

function EnemyTable() {
  const { enemies, stats, ui } = useMessages();
  const filter = enemyFilter.value;
  const alphabetical = useAlphabetical(availableEnemies.value, enemies);
  const listed = new Set(filterEnemies(filter));
  const ref = useRevealLocked(enemyDetail);
  const sorted = enemySort.sorted.value;
  const inOrder = (names: EnemyName[]) =>
    sorted
      ? names.toSorted(
          (a, b) => highestValue(b, sorted) - highestValue(a, sorted),
        )
      : names;
  const columns = ENEMY_COLUMNS.map((name) => ({
    name,
    group: 'base',
    ...(name === 'level'
      ? { short: ui.levelShort, full: ui.level }
      : stats[name]),
  }));
  return (
    <div key={filter} class={styles.scroller} data-scroll="y">
      {!listed.size && <p class={styles.empty}>{ui.noEnemies}</p>}
      <table class={styles.table} data-shown-group="base">
        <thead>
          <ColumnHeaders title={ui.enemy} columns={columns} sort={enemySort} />
        </thead>
        <tbody ref={ref}>
          {inOrder(alphabetical)
            .filter((enemy) => listed.has(enemy))
            .map((enemy) => (
              <EnemyRow key={enemy} enemy={enemy} />
            ))}
        </tbody>
      </table>
    </div>
  );
}

function EnemyRow({ enemy }: { enemy: EnemyName }) {
  const { enemies, ui } = useMessages();
  const { formatNumber } = useFormats();
  const sorted = enemySort.sorted.value;
  const isSelected = useComputed(() => enemyDetail.shown.value === enemy).value;
  const isLocked = useComputed(() => enemyDetail.locked.value === enemy).value;
  const isGone = useComputed(() => !isPresent(enemy, situation.value)).value;
  return (
    <tr
      data-name={enemy}
      data-gone={isGone || undefined}
      data-selected={isSelected || undefined}
      onClick={() => enemyDetail.toggleLock(enemy)}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') enemyDetail.preview(enemy);
      }}
    >
      <th scope="row">
        <div class={styles.names}>
          <button
            type="button"
            title={isGone ? ui.enemyIsGone : undefined}
            aria-pressed={layout.value === 'phone' ? undefined : isLocked}
          >
            <span class={styles.enemy}>
              <EnemyThumbnail enemy={enemy} />
              {enemies[enemy]}
            </span>
          </button>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: the icon in it has the action. */}
          {/* biome-ignore lint/a11y/useKeyWithClickEvents: it only keeps the click from the row. */}
          <span
            class={styles.encounter}
            onClick={(event) => event.stopPropagation()}
          >
            <EncounterIcon enemy={enemy} />
          </span>
        </div>
      </th>
      {ENEMY_COLUMNS.map((column) => (
        <td
          key={column}
          data-group="base"
          data-shown={column === enemySort.shown.value || undefined}
          data-sorted={column === sorted || undefined}
          style={
            column === sorted
              ? {
                  '--heat': (
                    relativeValue(column, highestValue(enemy, column)) ** 2
                  ).toFixed(2),
                }
              : undefined
          }
        >
          <span class={styles.cell}>
            <span class={styles.value}>
              {formatNumber(highestValue(enemy, column))}
            </span>
          </span>
          {column !== BaseStat.hp && (
            <Bar
              width={relativeValue(column, highestValue(enemy, column)) * 100}
              class={styles.bar}
            />
          )}
        </td>
      ))}
    </tr>
  );
}
