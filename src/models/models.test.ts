import { describe, expect, it } from 'vitest';
import { ALL_ELEMENTS, Element } from './element';
import {
  ALL_BASE_STATS,
  ALL_ELEMENTAL_STATS,
  ALL_STATS,
  ALL_STATUS_STATS,
  BaseStat,
  ElementalStat,
  StatusStat,
} from './stat';
import { ALL_STATUS, Status } from './status';

describe('model lists', () => {
  it.each([
    ['elements', ALL_ELEMENTS, Element],
    ['statuses', ALL_STATUS, Status],
    ['base stats', ALL_BASE_STATS, BaseStat],
    ['elemental stats', ALL_ELEMENTAL_STATS, ElementalStat],
    ['status stats', ALL_STATUS_STATS, StatusStat],
  ])('contain each of the %s once', (_name, list, values) => {
    expect([...list].sort()).toEqual(Object.values(values).sort());
  });

  it('combine base, elemental and status stats, in that order', () => {
    expect(ALL_STATS).toEqual([
      ...ALL_BASE_STATS,
      ...ALL_ELEMENTAL_STATS,
      ...ALL_STATUS_STATS,
    ]);
  });
});
