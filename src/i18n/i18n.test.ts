import { describe, expect, it } from 'vitest';
import release from '../../release.json';
import { fill, slotLabel, slotName, slotShortName } from './format';
import { MESSAGES } from './messages';
import { LANGUAGES, PAGES, PATHS, REDIRECTS } from './routes';

describe('routes', () => {
  it('are different for each page and language', () => {
    const paths = LANGUAGES.flatMap((language) =>
      Object.values(PATHS[language]),
    );
    expect(new Set(paths).size).toBe(LANGUAGES.length * PAGES.length);
  });

  it('are the end of each redirect', () => {
    const paths = LANGUAGES.flatMap((language) =>
      Object.values(PATHS[language]),
    );
    for (const [from, to] of Object.entries(REDIRECTS)) {
      expect(paths).toContain(to);
      expect(paths).not.toContain(from);
    }
  });

  it('have the same redirects in the web server', () => {
    const redirects = Object.fromEntries(
      release.redirects
        .filter(({ from }) => !from.endsWith('/'))
        .map(({ from, to }) => [from, to]),
    );
    expect(redirects).toEqual(REDIRECTS);
    expect(release.languageRedirect.languages).toEqual(LANGUAGES);
  });
});

describe('texts', () => {
  it('get their values', () => {
    expect(fill('{spell} → {slot}', { spell: 'Ultima', slot: 'HP' })).toBe(
      'Ultima → HP',
    );
  });

  it('name each type of slot', () => {
    expect(slotName(MESSAGES.en, 'elemDef2')).toBe('Elemental Defense 2');
    expect(slotName(MESSAGES.es, 'hp')).toBe('Vitalidad');
    expect(slotShortName(MESSAGES.es, 'elemDef2')).toBe('Def ELM 2');
    expect(slotLabel(MESSAGES.en, 'hp')).toBe('HP');
    expect(slotLabel(MESSAGES.en, 'stAtk')).toBe('Attack');
    expect(slotLabel(MESSAGES.en, 'stDef3')).toBe('Def 3');
  });
});
