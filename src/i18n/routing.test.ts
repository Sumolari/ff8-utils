import { describe, expect, it } from 'vitest';
import { availableLocales, getPathname, routing } from './routing';

describe('routing', () => {
  it('has a display name for each locale', () => {
    expect(Object.keys(availableLocales).sort()).toEqual(
      [...routing.locales].sort(),
    );
  });

  it.each([
    ['en', '/junctions/all', '/en/junctions/all'],
    ['es', '/junctions/all', '/es/enlaces/todos'],
    ['en', '/junctions/best', '/en/junctions/best'],
    ['es', '/junctions/best', '/es/enlaces/mejores'],
    ['es', '/junctions', '/es/enlaces'],
  ] as const)('localizes the %s path of %s', (locale, href, expected) => {
    expect(getPathname({ locale, href })).toBe(expected);
  });
});
