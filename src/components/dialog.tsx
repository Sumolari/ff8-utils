import type { Signal } from '@preact/signals';
import { type ComponentChildren, createContext } from 'preact';
import { useContext, useEffect, useRef } from 'preact/hooks';
import styles from './dialog.module.css';

interface Props {
  open: Pick<Signal<boolean>, 'value'>;
  label: string;
  class?: string;
  children: ComponentChildren;
}

// The menu of the phone opens the settings, so this element can be from before the previous dialog.
let opener: HTMLElement | null = null;

const rememberOpener = () => {
  const element = document.activeElement;
  if (element instanceof HTMLElement && element !== document.body)
    opener = element.closest('dialog') ? opener : element;
};

/** The page behind a dialog cannot get the focus, so the last dialog that closes gives it back. */
const focusOpener = () => {
  opener?.focus({ preventScroll: true });
  if (document.activeElement === opener) opener = null;
};

const CloseContext = createContext(() => {});

/** Returns the function that closes the dialog around the component. */
export const useCloseDialog = () => useContext(CloseContext);

/** A modal dialog. The browser keeps the focus inside it and closes it with the Escape key. */
export function Dialog({
  open,
  label,
  class: className = '',
  children,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const isOpen = open.value;

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement;
    rememberOpener();
    ref.current?.showModal();
    return () => {
      // A dialog can open above a different one, which gets the focus back.
      const isInDialog = previous?.isConnected && previous.closest('dialog');
      if (isInDialog && previous instanceof HTMLElement) previous.focus();
      else focusOpener();
    };
  }, [isOpen]);

  if (!isOpen) return null;
  const close = () => {
    open.value = false;
  };
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the Escape key also closes the dialog.
    <dialog
      ref={ref}
      aria-label={label}
      class={`${styles.dialog} ${className}`}
      onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <CloseContext.Provider value={close}>{children}</CloseContext.Provider>
    </dialog>
  );
}
