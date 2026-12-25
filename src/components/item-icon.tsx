import type { ItemKind, ItemSource } from '@/logic/items';
import styles from './item-icon.module.css';

export type IconName = ItemKind | ItemSource | 'spell' | 'weapons';

/** An icon for a type of item or for a way to get it. It is only decoration: its name is next to it. */
export function ItemIcon({ name }: { name: IconName }) {
  return <i aria-hidden="true" class={styles.icon} data-icon={name} />;
}
