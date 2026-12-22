import { ALL_STATS, type Stat } from '@/models/stat';

export const buildMaxStats = (overrides: Partial<Record<Stat, number>> = {}) =>
  ({
    ...Object.fromEntries(ALL_STATS.map((stat) => [stat, 100])),
    ...overrides,
  }) as Record<Stat, number>;
