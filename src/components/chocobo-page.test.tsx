import { screen, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { MESSAGES } from '@/i18n/messages';
import { LANGUAGES, PATHS } from '@/i18n/routes';
import { showSpoilers, storyPoint } from '@/state/store';
import { renderPage } from '@/test/render';

const region = (name: string) => within(screen.getByRole('region', { name }));

describe('the chocobo forests', () => {
  it('have their solutions in order, with their hidden items', () => {
    renderPage('chocobo');
    const solutions = region('The solution of each forest');
    expect(
      solutions
        .getAllByRole('heading', { level: 3 })
        .map(({ textContent }) => textContent),
    ).toEqual([
      "ABeginner's Forest",
      'BBasics Forest',
      'CRoaming Forest',
      'DForest of Solitude',
      'EForest of Fun',
      'FEnclosed Forest',
    ]);
    expect(
      solutions.getByRole('img', { name: /in the Enclosed Forest$/ }),
    ).toBeVisible();
    expect(solutions.getByRole('link', { name: 'Aura Stone' })).toHaveAttribute(
      'href',
      `${PATHS.en.itemList}#item-24`,
    );
  });

  it('show how to get the card, with a link to the other quest', () => {
    renderPage('chocobo');
    const sanctuary = region('Chocobo Sanctuary');
    expect(
      sanctuary.getByRole('link', { name: 'Chicobo Card' }),
    ).toHaveAttribute('href', `${PATHS.en.cardList}#card-81`);
    expect(
      sanctuary.getByRole('link', { name: 'Show the full quest' }),
    ).toHaveAttribute('href', PATHS.en.queen);
  });

  it.each(LANGUAGES)('mark all the names of the whistles: %s', (language) => {
    const { container } = renderPage('chocobo', language);
    const main = container.querySelector('main') as HTMLElement;
    const { whistles } = MESSAGES[language].chocoboTexts;
    for (const [whistle, name] of Object.entries(whistles)) {
      const marked = [
        ...main.querySelectorAll(`[data-whistle="${whistle}"]`),
      ].map(({ textContent }) => textContent);
      expect(marked).toEqual(
        main.textContent?.match(new RegExp(name, 'gi')) ?? [],
      );
      expect(marked.length).toBeGreaterThan(2);
    }
  });

  it('hide the pictures that are spoilers', () => {
    showSpoilers.value = false;
    storyPoint.value = 65;
    renderPage('chocobo');
    expect(screen.queryByRole('img', { name: /Enclosed/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Chicobo Card' })).toBeNull();
  });

  it.each(LANGUAGES)('have a page in each language: %s', (language) => {
    renderPage('chocobo', language);
    const { rules, sanctuary } = MESSAGES[language].chocoboTexts;
    expect(screen.getByRole('region', { name: rules })).toBeVisible();
    expect(screen.getByRole('region', { name: sanctuary })).toBeVisible();
  });
});
