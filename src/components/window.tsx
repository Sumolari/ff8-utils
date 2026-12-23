import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import styles from './window.module.css';

interface Props {
  title: string;
  class?: string;
  children: ComponentChildren;
}

/** A window of the game menu, with its title on the border. */
export function Window({ title, class: className = '', children }: Props) {
  const id = useId();
  return (
    <section aria-labelledby={id} class={`${styles.window} ${className}`}>
      <h2 id={id} class={styles.title}>
        {title}
      </h2>
      {children}
    </section>
  );
}
