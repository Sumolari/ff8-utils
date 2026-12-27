import type { CardSource } from '@/logic/cards';
import type { ItemKind, ItemSource } from '@/logic/items';
import type { SpellSource } from '@/logic/spell-sources';
import styles from './item-icon.module.css';

export type IconName =
  | ItemKind
  | ItemSource
  | CardSource
  | SpellSource
  | 'spell'
  | 'weapons'
  | 'junction'
  | 'character'
  | 'party';

/** An icon for a type of item or for a way to get it. It is only decoration: its name is next to it. */
export function ItemIcon({ name }: { name: IconName }) {
  return <i aria-hidden="true" class={styles.icon} data-icon={name} />;
}
