import { builtResult } from './edition';
import type { EnemyColumn } from './enemies';
import { HIGHEST_VALUES } from './enemies.build';

const highest = builtResult(HIGHEST_VALUES);

/** The value from 0 to 1, in relation to the highest one of all the enemies. */
export const relativeValue = (column: EnemyColumn, value: number) =>
  value / highest[column];
