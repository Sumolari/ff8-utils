import { describe, expect, it } from 'vitest';
import { codeOf } from './build-time';

const FILES = import.meta.glob<Record<string, unknown>>(
  '../src/**/*.build.ts',
  { eager: true },
);

describe('the results of the build', () => {
  it('writes the exports as code', () => {
    expect(codeOf({ A: [1, 2], B: { b: 'c' } })).toBe(
      'export const A = JSON.parse("[1,2]");\nexport const B = JSON.parse("{\\"b\\":\\"c\\"}");',
    );
  });

  it.each([Number.POSITIVE_INFINITY, new Map([[1, 2]]), () => 1, undefined])(
    'refuses a value that JSON changes: %s',
    (value) => {
      expect(() => codeOf({ VALUE: value })).toThrow('VALUE');
    },
  );

  it.each(Object.keys(FILES))('can write %s', (file) => {
    expect(codeOf(FILES[file])).toContain('export const');
  });
});
