import type { EnemyName } from '@/logic/enemies';
import { THUMBNAIL_COLUMNS, thumbnailCell } from '@/logic/thumbnails';
import styles from './enemy-thumbnail.module.css';

/** A small picture of the 3D model. It is only decoration: the name is next to it. */
export function EnemyThumbnail({ enemy }: { enemy: EnemyName }) {
  const { column, row } = thumbnailCell(enemy);
  return (
    <span
      aria-hidden="true"
      class={styles.thumbnail}
      style={{
        '--columns': THUMBNAIL_COLUMNS,
        '--column': column,
        '--row': row,
      }}
    />
  );
}
