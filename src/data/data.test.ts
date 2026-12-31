import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EDITIONS } from '@/data/editions';
import { MESSAGES, type Messages } from '@/i18n/messages';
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

/** The editions have only the differences of each language. */
const textKeys = ({ edition: _, ...texts }: Messages) =>
  messageKeys(texts).sort();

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
      expect(textKeys(messages)).toEqual(textKeys(MESSAGES.en));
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

describe('the differences of each language', () => {
  const code = Object.values(
    import.meta.glob<string>(['/src/logic/**/*.ts', '/src/state/*.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
  ).join('\n');

  it.each(EDITIONS)('all have an effect: $language', ({ data }) => {
    for (const name of Object.keys(data))
      expect(code).toMatch(new RegExp(`ofEdition\\(\\s*'${name}'`));
  });
});
