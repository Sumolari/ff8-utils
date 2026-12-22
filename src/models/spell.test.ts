import { describe, expect, it } from 'vitest';
import magic from '../../data/magic.json';
import { isJunctionableToStat } from './spell';
import { ALL_BASE_STATS, ElementalStat, StatusStat } from './stat';

describe('isJunctionableToStat', () => {
  it.each(ALL_BASE_STATS)('accepts any spell for %s', (stat) => {
    expect(isJunctionableToStat({ spell: magic.apocalypse, stat })).toBe(true);
  });

  it('accepts a base stat with a value of zero', () => {
    const spell = { ...magic.aero, hp: 0 };
    expect(isJunctionableToStat({ spell, stat: ALL_BASE_STATS[0] })).toBe(true);
  });

  it('accepts an elemental or status stat that has values', () => {
    expect(
      isJunctionableToStat({ spell: magic.aero, stat: ElementalStat.atk }),
    ).toBe(true);
    expect(
      isJunctionableToStat({ spell: magic.pain, stat: StatusStat.def }),
    ).toBe(true);
  });

  it('rejects an elemental or status stat that has no values', () => {
    expect(
      isJunctionableToStat({
        spell: magic.apocalypse,
        stat: ElementalStat.def,
      }),
    ).toBe(false);
    expect(
      isJunctionableToStat({ spell: magic.aero, stat: StatusStat.atk }),
    ).toBe(false);
  });
});
