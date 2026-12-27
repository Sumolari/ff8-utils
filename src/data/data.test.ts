import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MESSAGES } from '@/i18n/messages';
import { ALL_ELEMENTS } from '@/models/element';
import {
  ALL_BASE_STATS,
  ALL_ELEMENTAL_STATS,
  ALL_STATS,
  ALL_STATUS_STATS,
} from '@/models/stat';
import { ALL_STATUS } from '@/models/status';
import magic from './magic.json';

const EFFECTS = [...new Set([...ALL_ELEMENTS, ...ALL_STATUS])].sort();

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
      for (const stat of ALL_BASE_STATS)
        expect(spell[stat]).toBeGreaterThanOrEqual(0);
      for (const stat of ALL_ELEMENTAL_STATS)
        expect(ALL_ELEMENTS).toEqual(
          expect.arrayContaining(Object.keys(spell[stat])),
        );
      for (const stat of ALL_STATUS_STATS)
        expect(ALL_STATUS).toEqual(
          expect.arrayContaining(Object.keys(spell[stat])),
        );
    },
  );
});

it.each(EFFECTS)('%s has an icon with a shape and a color', (effect) => {
  const icon = readFileSync(`src/components/icons/${effect}.svg`, 'utf8');
  expect(icon).toContain('currentColor');
  const styles = readFileSync('src/components/effect-icons.module.css', 'utf8');
  expect(styles).toContain(`[data-effect="${effect}"]`);
  expect(styles).toContain(`./icons/${effect}.svg`);
});

describe('messages', () => {
  it.each(Object.entries(MESSAGES))(
    'have the same keys in English and in %s',
    (_language, messages) => {
      expect(messageKeys(messages).sort()).toEqual(
        messageKeys(MESSAGES.en).sort(),
      );
    },
  );

  it.each(Object.entries(MESSAGES))(
    'translate each spell, stat, element and status in %s',
    (_language, { spells, stats, effects }) => {
      expect(Object.keys(spells).sort()).toEqual(Object.keys(magic).sort());
      expect(Object.keys(stats).sort()).toEqual([...ALL_STATS].sort());
      expect(Object.keys(effects).sort()).toEqual(EFFECTS);
    },
  );
});
