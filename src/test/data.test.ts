import { describe, expect, it } from 'vitest';
import { ALL_ELEMENTS } from '@/models/element';
import {
  ALL_BASE_STATS,
  ALL_ELEMENTAL_STATS,
  ALL_STATS,
  ALL_STATUS_STATS,
} from '@/models/stat';
import { ALL_STATUS } from '@/models/status';
import magic from '../../data/magic.json';
import en from '../../messages/en.json';
import es from '../../messages/es.json';

const messageKeys = (messages: object, prefix = ''): string[] =>
  Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [`${prefix}${key}`]
      : messageKeys(value, `${prefix}${key}.`),
  );

describe('magic data', () => {
  it.each(Object.entries(magic))(
    'defines valid stats for %s',
    (_name, spell) => {
      expect(Object.keys(spell).sort()).toEqual([...ALL_STATS].sort());

      for (const stat of ALL_BASE_STATS) {
        expect(spell[stat]).toBeGreaterThanOrEqual(0);
      }
      for (const stat of ALL_ELEMENTAL_STATS) {
        expect(ALL_ELEMENTS).toEqual(
          expect.arrayContaining(Object.keys(spell[stat])),
        );
      }
      for (const stat of ALL_STATUS_STATS) {
        expect(ALL_STATUS).toEqual(
          expect.arrayContaining(Object.keys(spell[stat])),
        );
      }
    },
  );
});

describe('messages', () => {
  it('have the same keys in English and Spanish', () => {
    expect(messageKeys(es).sort()).toEqual(messageKeys(en).sort());
  });

  it.each([
    ['en', en],
    ['es', es],
  ])('translate each spell, stat, element and status in %s', (_locale, m) => {
    expect(Object.keys(m.Spells).sort()).toEqual(Object.keys(magic).sort());
    expect(Object.keys(m.Stats)).toEqual(
      expect.arrayContaining([...ALL_STATS, ...ALL_ELEMENTS, ...ALL_STATUS]),
    );
  });
});
