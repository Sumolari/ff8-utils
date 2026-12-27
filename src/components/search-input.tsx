import type { ComponentProps } from 'preact';
import { useRef } from 'preact/hooks';
import { useMessages } from './messages-context';
import styles from './search-input.module.css';

interface Props
  extends Omit<ComponentProps<'input'>, 'type' | 'role' | 'list' | 'onInput'> {
  role?: 'combobox';
  label: string;
  value: string;
  onQuery: (query: string) => void;
}

/** A search field with a button that empties it. */
export function SearchInput({ label, value, onQuery, ...attributes }: Props) {
  const { ui } = useMessages();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div class={styles.search}>
      <input
        {...attributes}
        ref={ref}
        type="search"
        list={undefined}
        aria-label={label}
        placeholder={label}
        value={value}
        onInput={({ currentTarget }) => onQuery(currentTarget.value)}
      />
      {value && (
        <button
          type="button"
          class={styles.clear}
          aria-label={ui.clearSearch}
          title={ui.clearSearch}
          onClick={() => {
            onQuery('');
            ref.current?.focus();
          }}
        />
      )}
    </div>
  );
}
