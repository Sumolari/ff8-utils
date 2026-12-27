import { CloseButton } from './dialog-window';
import styles from './picker.module.css';

interface Props {
  label: string;
  listId: string;
  /** The IDs of the options in the document, in the order of the list. */
  options: string[];
  active: number;
  query: string;
  onQuery: (query: string) => void;
  onActive: (index: number) => void;
  onChoose: (index: number) => void;
}

/** The search field of a list of options. It keeps the focus, and the arrow keys move in the list. */
export function PickerField({
  label,
  listId,
  options,
  active,
  query,
  onQuery,
  onActive,
  onChoose,
}: Props) {
  const onKeyDown = (event: KeyboardEvent) => {
    // With a Japanese keyboard, Enter also accepts the letters.
    if (!options.length || event.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      onChoose(active);
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (active + step + options.length) % options.length;
    onActive(next);
    document
      .getElementById(options[next])
      ?.scrollIntoView({ block: 'nearest' });
  };
  return (
    <div class={styles.field}>
      <input
        type="search"
        // biome-ignore lint/a11y/noRedundantRoles: without a "list" element, the role is only "searchbox".
        role="combobox"
        list={undefined}
        aria-label={label}
        aria-expanded={options.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={options[active]}
        placeholder={label}
        autocomplete="off"
        autocapitalize="none"
        spellcheck={false}
        value={query}
        onInput={({ currentTarget }) => {
          onQuery(currentTarget.value);
          onActive(0);
        }}
        onKeyDown={onKeyDown}
      />
      <CloseButton />
    </div>
  );
}
