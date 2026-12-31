import { screen, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { MESSAGES } from '@/i18n/messages';
import { LANGUAGES, PATHS } from '@/i18n/routes';
import { FORESTS, SANCTUARY_ROUTE } from '@/logic/chocobo-forests';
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

  it('have a map for each forest, one for all, and one with the way', () => {
    const { container } = renderPage('chocobo');
    const solutions = region('The solution of each forest');
    const maps = solutions.getAllByRole('group', {
      name: /on the map of the world$/,
    });
    expect(
      maps.map((map) => map.querySelector('[class*="letter"]')?.textContent),
    ).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    for (const map of maps)
      expect(map.querySelector('[data-route]')).toBeNull();
    expect(
      region('Chocobo Sanctuary').getByRole('group', {
        name: 'The way of the chocobo to the Sanctuary',
      }),
    ).toBeVisible();
    expect(container.querySelectorAll('[data-route]')).toHaveLength(
      SANCTUARY_ROUTE.length,
    );
  });

  it('show each map in a large dialog', async () => {
    const { user } = renderPage('chocobo');
    const buttons = screen.getAllByRole('button', { name: 'Enlarge the map' });
    expect(buttons).toHaveLength(FORESTS.length + 2);
    for (const [index, title, letters] of [
      [0, 'Map of the world', 'ABCDEFG'],
      [3, 'The Roaming Forest on the map of the world', 'C'],
      [7, 'The way of the chocobo to the Sanctuary', 'ABCG'],
    ] as const) {
      await user.click(buttons[index]);
      const dialog = screen.getByRole('dialog', { name: title });
      expect(
        [...dialog.querySelectorAll('[class*="letter"]')]
          .map(({ textContent }) => textContent)
          .join(''),
      ).toBe(letters);
      expect(dialog.querySelectorAll('[data-route]')).toHaveLength(
        index === 7 ? SANCTUARY_ROUTE.length : 0,
      );
      await user.click(
        within(dialog).getAllByRole('button', { name: 'Close' })[0],
      );
    }
  });

  it.each(LANGUAGES)(
    'link each name of a forest to its solution: %s',
    (language) => {
      const { container } = renderPage('chocobo', language);
      const { forests, sanctuary, sanctuaryShort } =
        MESSAGES[language].chocoboTexts;
      const links = [...container.querySelectorAll('main a[href*="#forest-"]')];
      const names = FORESTS.map(({ id }) => forests[id].name);
      expect(links.map(({ textContent }) => textContent)).toEqual([
        ...names,
        sanctuary,
        ...[2, 0, 1].map((index) => `${'ABC'[index]} ${names[index]}`),
      ]);
      for (const link of links)
        expect(
          container.querySelector((link as HTMLAnchorElement).hash),
        ).toBeVisible();
      expect(container.querySelector('#forest-sanctuary ol')).toHaveTextContent(
        `G ${sanctuaryShort}`,
      );
    },
  );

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
