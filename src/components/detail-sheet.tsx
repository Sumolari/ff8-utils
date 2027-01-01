import type { ComponentChildren } from 'preact';
import { afterQuestion } from '@/state/after-question';
import type { Detail } from '@/state/detail';
import { mentions } from '@/state/store';
import styles from './detail-sheet.module.css';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';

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
  const name = detail.shown.value;
  if (name === null) return null;
  return (
    <DialogWindow
      open={afterQuestion(detail.open)}
      title={title}
      class={mentions.value.length ? styles.covered : undefined}
    >
      {/* Safari keeps the shadows of the previous entry if the area is the same element. */}
      <DialogBody key={name}>{children(name)}</DialogBody>
      <DialogActions autofocus />
    </DialogWindow>
  );
}
