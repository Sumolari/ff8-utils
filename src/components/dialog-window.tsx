import type { Signal } from '@preact/signals';
import type { ComponentChildren, HTMLAttributes } from 'preact';
import { Dialog, useCloseDialog } from './dialog';
import styles from './dialog-window.module.css';
import { useMessages } from './messages-context';
import { Window } from './window';

interface WindowProps {
  open: Pick<Signal<boolean>, 'value'>;
  title: string;
  /** The name for screen readers, if the title is too short. */
  label?: string;
  /** Sets `--dialog-width` and `--dialog-height`. */
  class?: string;
  /** Only the content can close the dialog. */
  isRequired?: boolean;
  children: ComponentChildren;
}

/** The base of the dialogs: a window in the middle of the screen, or at the bottom of a phone. */
export function DialogWindow({
  open,
  title,
  label = title,
  class: className = '',
  isRequired,
  children,
}: WindowProps) {
  return (
    <Dialog
      open={open}
      label={label}
      class={`${styles.dialog} ${className}`}
      isRequired={isRequired}
    >
      <Window title={title} class={styles.window}>
        {children}
      </Window>
    </Dialog>
  );
}

interface BodyProps extends HTMLAttributes<HTMLDivElement> {
  class?: string;
  children: ComponentChildren;
}

/** The part of a dialog that scrolls. */
export function DialogBody({
  class: className = '',
  children,
  ...attributes
}: BodyProps) {
  return (
    <div {...attributes} class={`${styles.body} ${className}`} data-scroll="y">
      {children}
    </div>
  );
}

interface CloseProps {
  class?: string;
  /** The button gets the focus when the dialog opens. */
  autofocus?: boolean;
}

export function CloseButton({ class: className = '', autofocus }: CloseProps) {
  const { ui } = useMessages();
  const close = useCloseDialog();
  return (
    <button
      type="button"
      autofocus={autofocus}
      class={`button ${className}`}
      onClick={close}
    >
      {ui.close}
    </button>
  );
}

interface ActionsProps {
  autofocus?: boolean;
  hasClose?: boolean;
  children?: ComponentChildren;
}

/** The buttons at the end of a dialog. The last one usually closes it. */
export function DialogActions({
  autofocus,
  hasClose = true,
  children,
}: ActionsProps) {
  return (
    <div class={styles.actions}>
      {children}
      {hasClose && <CloseButton autofocus={autofocus} />}
    </div>
  );
}
