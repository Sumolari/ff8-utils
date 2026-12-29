import { screen, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { MESSAGES } from '@/i18n/messages';
import { LANGUAGES, type Language, PATHS } from '@/i18n/routes';
import { QUEST_LINKS } from '@/logic/queen-quest';
import { showSpoilers, storyPoint } from '@/state/store';
import { renderPage } from '@/test/render';

const region = (name: string) => within(screen.getByRole('region', { name }));

describe('the quest of the Queen of Cards', () => {
  it('has the five exchanges in their order, with links to the players', () => {
    renderPage('queen');
    const order = region('Suggested order');
    const steps = order.getAllByRole('heading', { level: 3 });
    expect(steps.map(({ textContent }) => textContent)).toEqual(
      [1, 2, 3, 4, 5].map((number) => `Step ${number}`),
    );
    expect(order.getByRole('link', { name: /^Flo/ })).toHaveAttribute(
      'href',
      `${PATHS.en.playerList}#player-120`,
    );
    expect(order.getAllByRole('link', { name: 'Doomtrain Card' })).toHaveLength(
      2,
    );
  });

  it('shows where the Queen can go from each region', () => {
    renderPage('queen');
    const rows = region('Where the Queen goes').getAllByRole('row');
    expect(rows).toHaveLength(9);
    expect(rows[1]).toHaveTextContent(
      /^Balamb.*62\.5%.*Deling.*37\.5%.*Dollet/,
    );
    for (const row of rows.slice(1)) {
      const links = within(row).getAllByRole('link');
      expect(links.length).toBeGreaterThan(1);
      for (const link of links)
        expect(link.previousElementSibling).toHaveClass(/thumbnail/);
    }
  });

  it('has links to the players and the places in its texts', () => {
    renderPage('queen');
    const link = (window: string, name: string) =>
      region(window).getAllByRole('link', { name })[0];
    const player = (number: number) =>
      `${PATHS.en.playerList}#player-${number}`;
    expect(link('How the quest works', 'Queen')).toHaveAttribute(
      'href',
      player(48),
    );
    expect(link('How the quest works', 'her son')).toHaveAttribute(
      'href',
      player(70),
    );
    expect(link('On disc 4', 'Queen')).toHaveAttribute('href', player(1));
    expect(link('Suggested order', 'Balamb')).toHaveAttribute(
      'href',
      `${PATHS.en.zoneList}#zone-85`,
    );
  });

  it('has the same links in all the languages', () => {
    const linksOf = (language: Language) => {
      const { queenTexts, cardTexts, playerTexts } = MESSAGES[language];
      const texts = [queenTexts, cardTexts.queenHint, playerTexts.queenNote];
      const names = JSON.stringify(texts).matchAll(/\]\((\w+)\)/g);
      return [...names].map(([, name]) => name).toSorted();
    };
    const expected = linksOf('en');
    for (const name of expected) expect(QUEST_LINKS).toHaveProperty(name);
    for (const language of LANGUAGES)
      expect(new Set(linksOf(language))).toEqual(new Set(expected));
  });

  it('hides the players and the cards that come later', async () => {
    showSpoilers.value = false;
    storyPoint.value = 0;
    const { user } = renderPage('queen');
    const order = region('Suggested order');
    expect(order.queryByRole('link', { name: /^Flo/ })).toBeNull();
    const [hidden] = order.getAllByRole('button', { name: 'Hidden card' });
    await user.click(hidden);
    expect(
      order.getAllByRole('link', { name: / Card$/ }).length,
    ).toBeGreaterThan(0);
  });
});
