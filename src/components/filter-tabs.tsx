import type { Signal } from '@preact/signals';
import { useMessages } from './messages-context';
import styles from './places-table.module.css';

interface Props<Filter extends string> {
  filters: readonly Filter[];
  selected: Signal<Filter>;
  names: Record<Filter, string>;
  countOf: (filter: Filter) => number;
}

export function FilterTabs<Filter extends string>({
  filters,
  selected,
  names,
  countOf,
}: Props<Filter>) {
  const { zoneTexts } = useMessages();
  return (
    // biome-ignore lint/a11y/useSemanticElements: the group is not a part of a form.
    <div role="group" aria-label={zoneTexts.filter} class={styles.tabs}>
      {filters.map((filter) => (
        <button
          key={filter}
          type="button"
          aria-pressed={filter === selected.value}
          onClick={() => {
            selected.value = filter;
          }}
        >
          {names[filter]} <small>{countOf(filter)}</small>
        </button>
      ))}
    </div>
  );
}
