import styles from './card-picture.module.css';

const COLUMNS = 11;

/** A small card. It is only decoration: the name is next to it. */
export function CardPicture({
  id,
  isHidden,
}: {
  id: number;
  isHidden?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      class={styles.card}
      data-hidden={isHidden || undefined}
      style={{ '--column': id % COLUMNS, '--row': Math.floor(id / COLUMNS) }}
    />
  );
}
