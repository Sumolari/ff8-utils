// See integrations/build-time.ts.
import { EDITIONS } from '@/data/editions';
import { forEditions } from './edition';
import {
  ALL_ENEMIES,
  columnValue,
  ENEMY_COLUMNS,
  type EnemyColumn,
  levelsOf,
  WHOLE_GAME,
} from './enemies';

/** The highest value of all the enemies. */
export const HIGHEST_VALUES = forEditions(
  EDITIONS,
  () =>
    Object.fromEntries(
      ENEMY_COLUMNS.map((column) => [
        column,
        Math.max(
          ...ALL_ENEMIES.map((enemy) =>
            columnValue(enemy, column, levelsOf(enemy, WHOLE_GAME).at(-1) ?? 1),
          ),
        ),
      ]),
    ) as Record<EnemyColumn, number>,
);
