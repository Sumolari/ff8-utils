import styles from './play-number.module.css';

/** The place of a card or of a cell in the sequence of plays. The name of its button has the same data. */
export function PlayNumber({ number }: { number: number }) {
  return (
    <b aria-hidden="true" class={styles.number}>
      {number}
    </b>
  );
}
