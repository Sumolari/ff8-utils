import type { ComponentChildren } from 'preact';
import styles from './tooltip.module.css';

interface Props {
  text: string;
  /** The name for a screen reader, if the text is not sufficient. */
  label?: string;
  class?: string;
  children?: ComponentChildren;
}

/** A small picture with a text below the pointer. It is not a button, so a long list has few stops for the keys. */
export function HoverTip({
  text,
  label = text,
  class: look = '',
  children,
}: Props) {
  return (
    <span class={styles.tip}>
      <span role="img" aria-label={label} class={`${styles.trigger} ${look}`}>
        {children}
      </span>
      <span aria-hidden="true" class={styles.tooltip}>
        {text}
      </span>
    </span>
  );
}
