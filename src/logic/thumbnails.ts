import { ALL_ENEMIES, type EnemyName } from './enemies';

export const THUMBNAIL_COLUMNS = 12;

/** The place of an enemy in the image that has all the thumbnails. */
export const thumbnailCell = (enemy: EnemyName) => {
  const index = ALL_ENEMIES.indexOf(enemy);
  return {
    column: index % THUMBNAIL_COLUMNS,
    row: Math.floor(index / THUMBNAIL_COLUMNS),
  };
};
