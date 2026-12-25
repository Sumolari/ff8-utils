import type { ComponentChildren } from 'preact';
import type { Detail } from '@/state/detail';
import styles from './detail-sheet.module.css';
import { Dialog } from './dialog';
import { useMessages } from './messages-context';
import { Window } from './window';

interface Props<Name extends string | number> {
  detail: Detail<Name>;
  title: string;
  children: (name: Name) => ComponentChildren;
}

/** The details of an entry on the phone. */
export function DetailSheet<Name extends string | number>({
  detail,
  title,
  children,
}: Props<Name>) {
  const { ui } = useMessages();
  const name = detail.shown.value;
  if (!name) return null;
  return (
    <Dialog open={detail.open} label={title} class="sheet">
      <Window title={title} class={styles.window}>
        {/* Safari keeps the shadows of the previous entry if the area is the same element. */}
        <div key={name} class={styles.body} data-scroll="y">
          {children(name)}
        </div>
        <button
          type="button"
          autofocus
          class="button"
          onClick={() => {
            detail.open.value = false;
          }}
        >
          {ui.close}
        </button>
      </Window>
    </Dialog>
  );
}
