import { act, cleanup } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EDITION_OF, EDITIONS } from '@/data/editions';
import { MESSAGES } from '@/i18n/messages';
import { type Language, PAGES, PATHS } from '@/i18n/routes';
import { FIRST_EDITION, selectEdition } from '@/logic/edition';
import { ENEMIES } from '@/logic/enemies';
import { gfOf } from '@/logic/guardian-forces';
import { timelineLength } from '@/logic/story';
import { renderPage } from '@/test/render';

const WITH_DATA = EDITIONS.filter(({ data }) => Object.keys(data).length).map(
  ({ language }) => language,
);

beforeEach(() => {
  vi.stubGlobal(
    'Worker',
    class {
      postMessage() {}
      terminate() {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  selectEdition(FIRST_EDITION);
});

/** The names of the generated identifiers depend on the number of components before them. */
const contentOf = (container: Element) => {
  const copy = container.cloneNode(true) as Element;
  // It says the change of language to the screen readers.
  copy.querySelector('[class*="announcement"]')?.remove();
  return copy.innerHTML.replace(/\bP\d+-\d+\b/g, 'ID');
};

describe('the data of each language', () => {
  it('are the ones of its discs', () => {
    selectEdition(EDITION_OF.es);
    const sleep = ENEMIES['seifer-1st-battle'].statuses.sleep;
    const length = timelineLength();
    const mug = structuredClone(ENEMIES.wendigo.mug);
    expect(gfOf('leviathan').draw).toBeDefined();

    selectEdition(EDITION_OF.ja);
    expect(ENEMIES['seifer-1st-battle'].statuses.sleep).not.toBe(sleep);
    expect(timelineLength()).toBe(length - 1);
    expect(ENEMIES.wendigo.mug).not.toEqual(mug);

    selectEdition(EDITION_OF.es);
    expect(ENEMIES['seifer-1st-battle'].statuses.sleep).toBe(sleep);
    expect(ENEMIES.wendigo.mug).toEqual(mug);
  });

  it.each(
    WITH_DATA.flatMap((language) =>
      PAGES.map((page): [Language, (typeof PAGES)[number]] => [language, page]),
    ),
  )(
    'are the same after a change to %s in the page %s',
    async (language, page) => {
      const whole = contentOf(renderPage(page, language).container);
      await act(cleanup);
      selectEdition(EDITION_OF.en);
      document.documentElement.lang = 'en';
      const { container } = renderPage(page, 'en');
      const link = document.createElement('a');
      link.href = PATHS[language][page];
      link.hreflang = language;
      document.body.append(link);
      link.click();
      link.remove();
      await expect.poll(() => document.documentElement.lang).toBe(language);
      await act(async () => {});
      expect(contentOf(container)).toBe(whole);
      expect(MESSAGES[language].edition.language).toBe(language);
    },
  );
});
