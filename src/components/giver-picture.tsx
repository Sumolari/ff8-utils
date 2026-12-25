import { GIVER_MODELS, type Gift } from '@/logic/items';
import styles from './giver-picture.module.css';
import { Portrait } from './portrait';

const COLUMNS = 12;

/** The head of the character that gives an item, or a mark for a place. The name is next to it. */
export function GiverPicture({ gift: { character, model } }: { gift: Gift }) {
  if (character) return <Portrait name={character} class={styles.portrait} />;
  if (!model) return <i aria-hidden="true" class={styles.mark} />;
  const index = GIVER_MODELS.indexOf(model);
  return (
    <span
      aria-hidden="true"
      class={styles.head}
      style={{
        '--column': index % COLUMNS,
        '--row': Math.floor(index / COLUMNS),
      }}
    />
  );
}
