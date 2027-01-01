import type { Signal } from '@preact/signals';
import { type ComponentChildren, createContext } from 'preact';
import { useContext, useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import styles from './dialog.module.css';

interface Props {
  open: Pick<Signal<boolean>, 'value'>;
  label: string;
  class?: string;
  /** Only the content can close the dialog. */
  isRequired?: boolean;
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
  isRequired = false,
  children,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const previous = useRef<Element | null>(null);
  const isOpen = open.value;

  // The effects of the content run after this one, when the dialog is visible and can scroll.
  useLayoutEffect(() => {
    if (!isOpen) return;
    previous.current = document.activeElement;
    rememberOpener();
    ref.current?.showModal();
  }, [isOpen]);
  // The page cannot get the focus until the dialog is out of the document.
  useEffect(() => {
    if (!isOpen) return;
    const { current: element } = previous;
    return () => {
      // A dialog can open above a different one, which gets the focus back.
      const isInDialog = element?.isConnected && element.closest('dialog');
      if (isInDialog && element instanceof HTMLElement) element.focus();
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
      closedby={isRequired ? 'none' : undefined}
      // Not all the browsers know `closedby`.
      onCancel={(event) => {
        if (isRequired) event.preventDefault();
      }}
      onClose={close}
      onClick={(event) => {
        if (!isRequired && event.target === event.currentTarget) close();
      }}
    >
      <CloseContext.Provider value={close}>{children}</CloseContext.Provider>
    </dialog>
  );
}
