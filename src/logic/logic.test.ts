import { describe, expect, it } from 'vitest';
import { formatsOf } from '@/i18n/format';
import { BaseStat, ElementalStat, StatusStat } from '@/models/stat';
import {
  type Junctions,
  parseJunctions,
  place,
  release,
  slotOfSpell,
  totalEffect,
} from './junctions';
import {
  ALL_SLOTS,
  ELEMENT_DEFENSE_SLOTS,
  groupOfStat,
  slotsOfStat,
  statOfSlot,
  tabOfSlot,
} from './slots';
import { barWidths } from './spell-bars';
import { ALL_SPELLS, hasEffect, iconColumns, powerOf } from './spells';
import { RANKING } from './spells.build';

describe('slots', () => {
  it('are 19: 9 stats, 2 attacks and 8 defenses', () => {
    expect(ALL_SLOTS).toHaveLength(19);
    expect(slotsOfStat(ElementalStat.def)).toEqual(ELEMENT_DEFENSE_SLOTS);
    expect(slotsOfStat(StatusStat.atk)).toEqual(['stAtk']);
  });

  it('know their stat, group and tab', () => {
    expect(statOfSlot('stDef4')).toBe(StatusStat.def);
    expect(groupOfStat(StatusStat.def)).toBe('status');
    expect(groupOfStat(BaseStat.hp)).toBe('base');
    expect(tabOfSlot('hp')).toBe('spells');
    expect(tabOfSlot('elemAtk')).toBe('attacks');
    expect(tabOfSlot('elemDef1')).toBe('defenses');
  });
});

describe('spells', () => {
  const { formatChange, formatValue } = formatsOf('en');

  it('give a number or the average percentage of their effects', () => {
    expect(formatValue('ultima', BaseStat.hp)).toBe('6,000');
    expect(formatsOf('es').formatValue('ultima', BaseStat.hp)).toBe('6.000');
    expect(formatValue('firaga', ElementalStat.def)).toBe('150%');
    expect(powerOf('ultima', ElementalStat.atk)).toBe(0);
    expect(hasEffect('ultima', ElementalStat.atk)).toBe(false);
  });

  it('show the sign of a change', () => {
    expect(formatChange(20, BaseStat.hp)).toBe('+20');
    expect(formatChange(-20, ElementalStat.def)).toBe('−20%');
    expect(formatChange(0, BaseStat.hp)).toBe('0');
  });

  it('are in order, with the ones without effect at the end', () => {
    const ranking = RANKING[ElementalStat.atk];
    const useful = ranking.filter((spell) =>
      hasEffect(spell, ElementalStat.atk),
    );
    expect(ranking).toHaveLength(ALL_SPELLS.length);
    expect(ranking.slice(0, useful.length)).toEqual(useful);
    const hp = RANKING[BaseStat.hp].map((spell) => powerOf(spell, BaseStat.hp));
    expect(hp).toEqual([...hp].sort((a, b) => b - a));
  });

  it('have a second bar above 100%', () => {
    expect(barWidths('firaga', ElementalStat.def)).toEqual({
      width: 100,
      extra: 50,
    });
    expect(barWidths('ultima', BaseStat.str)).toEqual({ width: 100, extra: 0 });
    expect(barWidths(null, BaseStat.str)).toEqual({ width: 0, extra: 0 });
  });

  it.each([
    [1, 1],
    [3, 3],
    [4, 2],
    [6, 3],
    [7, 1],
  ])('put %i icons in %i columns', (count, columns) => {
    expect(iconColumns(count)).toBe(columns);
  });
});

describe('place', () => {
  const junctions: Junctions = { hp: 'full', str: 'ultima' };

  it('junctions a spell to an empty slot', () => {
    expect(place({}, 'ultima', 'hp')).toEqual({ hp: 'ultima' });
  });

  it('moves a spell that is in another slot', () => {
    expect(place(junctions, 'ultima', 'hp')).toEqual({ hp: 'ultima' });
  });

  it('exchanges the spells of two slots', () => {
    expect(place(junctions, 'ultima', 'hp', 'str')).toEqual({
      hp: 'ultima',
      str: 'full',
    });
  });

  it('releases the replaced spell when it has no effect on the other slot', () => {
    expect(
      place({ elemAtk: 'firaga', hp: 'full' }, 'firaga', 'hp', 'elemAtk'),
    ).toEqual({ hp: 'firaga' });
  });

  it('does nothing when the spell has no effect on the slot', () => {
    expect(place(junctions, 'ultima', 'elemAtk')).toBe(junctions);
    expect(place(junctions, 'ultima', 'str', 'str')).toBe(junctions);
  });

  it('releases a spell', () => {
    expect(place(junctions, 'ultima', 'out')).toEqual({ hp: 'full' });
    expect(release(junctions, 'hp')).toEqual({ str: 'ultima' });
    expect(slotOfSpell(junctions, 'full')).toBe('hp');
  });
});

it('totalEffect adds the percentages of the slots', () => {
  const junctions: Junctions = { elemDef1: 'shell', elemDef2: 'firaga' };
  expect(totalEffect(junctions, ELEMENT_DEFENSE_SLOTS, 'fire')).toBe(170);
  expect(totalEffect(junctions, ELEMENT_DEFENSE_SLOTS, 'ice')).toBe(20);
});

it('parseJunctions keeps only correct junctions', () => {
  expect(parseJunctions(null)).toEqual({});
  expect(parseJunctions('text')).toEqual({});
  expect(
    parseJunctions({
      hp: 'ultima',
      str: 'ultima',
      mag: 'unknown',
      spr: 'toString',
      elemAtk: 'full',
      other: 'full',
      stDef1: 'esuna',
    }),
  ).toEqual({ hp: 'ultima', stDef1: 'esuna' });
});
