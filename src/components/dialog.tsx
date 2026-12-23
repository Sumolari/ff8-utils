import type { Signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import styles from './dialog.module.css';

type Props = {
  open: Signal<boolean>;
  label: string;
  class?: string;
  children: ComponentChildren;
};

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
    if (isOpen) ref.current?.showModal();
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
      {children}
    </dialog>
  );
}
