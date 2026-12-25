import styles from './weapon-picture.module.css';

const COLUMNS = 7;

/** A picture of the 3D model of a weapon. It is only decoration: the name is next to it. */
export function WeaponPicture({ index }: { index: number }) {
  return (
    <span
      aria-hidden="true"
      class={styles.weapon}
      style={{
        '--column': index % COLUMNS,
        '--row': Math.floor(index / COLUMNS),
      }}
    />
  );
}
