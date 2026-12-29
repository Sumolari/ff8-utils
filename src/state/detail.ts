import { batch, computed, type ReadonlySignal, signal } from '@preact/signals';

/**
 * The entry of a list that the details show. An entry under the pointer is only a preview. A locked
 * entry stays when the pointer is on a different one. The phone shows the details in a dialog.
 */
export const createDetail = <Name extends string | number>(
  layout: ReadonlySignal<'computer' | 'tablet' | 'phone'>,
) => {
  const shown = signal<Name | null>(null);
  const locked = signal<Name | null>(null);
  const open = signal(false);

  const preview = (name: Name) => {
    if (!locked.value && !open.value) shown.value = name;
  };
  const lock = (name: Name) =>
    batch(() => {
      const isPhone = layout.value === 'phone';
      shown.value = name;
      open.value = isPhone;
      locked.value = isPhone ? null : name;
    });
  const unlock = () =>
    batch(() => {
      locked.value = null;
      // A finger does not point at a different entry, so the details close.
      if (layout.value !== 'computer') shown.value = null;
    });
  const toggleLock = (name: Name) =>
    locked.value === name ? unlock() : lock(name);
  /** The entry that the user selected. A preview is not a selection. */
  const selected = computed(
    () => locked.value ?? (open.value ? shown.value : null),
  );
  const select = (name: Name | null) => {
    if (name !== null) lock(name);
    else if (locked.value !== null) unlock();
    else open.value = false;
  };
  const reset = () =>
    batch(() => {
      shown.value = null;
      locked.value = null;
      open.value = false;
    });
  return {
    shown,
    locked,
    open,
    selected,
    preview,
    lock,
    unlock,
    toggleLock,
    select,
    reset,
  };
};
export type Detail<Name extends string | number> = ReturnType<
  typeof createDetail<Name>
>;

/** The column that sorts a table from the highest value, and the one that the phone shows. */
export const createSort = <Column extends string>(first: Column) => {
  /** Without it, the entries are sorted by name. */
  const sorted = signal<Column | null>(null);
  const shown = signal<Column>(first);

  const by = (column: Column) =>
    batch(() => {
      sorted.value = column;
      shown.value = column;
    });
  const toggle = (column: Column) => {
    if (sorted.value === column) sorted.value = null;
    else by(column);
  };
  const reset = () =>
    batch(() => {
      sorted.value = null;
      shown.value = first;
    });
  return { sorted, shown, by, toggle, reset };
};
export type Sort<Column extends string> = ReturnType<typeof createSort<Column>>;
