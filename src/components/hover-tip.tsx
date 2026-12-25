import type { ComponentChildren } from 'preact';
import styles from './tooltip.module.css';

interface Props {
  text: string;
  class?: string;
  children?: ComponentChildren;
}

/** A small picture with a text below the pointer. It is not a button, so a long list has few stops for the keys. */
export function HoverTip({ text, class: look = '', children }: Props) {
  return (
    <span class={styles.tip}>
      <span role="img" aria-label={text} class={`${styles.trigger} ${look}`}>
        {children}
      </span>
      <span aria-hidden="true" class={styles.tooltip}>
        {text}
      </span>
    </span>
  );
}
