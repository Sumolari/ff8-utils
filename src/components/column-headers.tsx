import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Sort } from '@/state/detail';
import styles from './table-page.module.css';

interface Props<Column extends string> {
  /** The title of the first column, with the names. */
  title: string;
  columns: { name: Column; group: string; short: string; full: string }[];
  sort: Sort<Column>;
  /** The last header, without an order. */
  children?: ComponentChildren;
}

export function ColumnHeaders<Column extends string>({
  title,
  columns,
  sort,
  children,
}: Props<Column>) {
  const sorted = sort.sorted.value;
  const shown = sort.shown.value;
  const ref = useRef<HTMLTableRowElement>(null);

  // On the phone, the headers are a line that scrolls.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new column can be out of view.
  useEffect(() => {
    const row = ref.current;
    const header = row?.querySelector<HTMLElement>('[data-shown]');
    if (!row || !header || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft =
      header.offsetLeft - (row.clientWidth - header.offsetWidth) / 2;
  }, [shown]);

  return (
    <tr ref={ref} data-scroll="x">
      <th
        scope="col"
        class={styles.corner}
        aria-sort={sorted ? undefined : 'ascending'}
      >
        {title}
      </th>
      {columns.map(({ name, group, short, full }) => {
        const isSorted = name === sorted;
        return (
          <th
            key={name}
            scope="col"
            data-group={group}
            data-shown={name === shown || undefined}
            data-sorted={isSorted || undefined}
            aria-sort={isSorted ? 'descending' : undefined}
          >
            <button
              type="button"
              title={full}
              onClick={() => sort.toggle(name)}
            >
              {short}
            </button>
          </th>
        );
      })}
      {children}
    </tr>
  );
}
