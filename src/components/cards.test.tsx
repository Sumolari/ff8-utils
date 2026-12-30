import { screen, within } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { PATHS } from '@/i18n/routes';
import { PLAYERS } from '@/logic/card-players';
import { STORAGE_KEY } from '@/state/browser';
import { hands, match, rivalPlayer, slotName } from '@/state/solver';
import { renderPage } from '@/test/render';

const open = (hash: string, state: object = { story: 1750 }) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  window.location.hash = hash;
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const panel = (name: string) => screen.getByRole('region', { name });
const siren = PLAYERS.find(({ card }) => card === 85);

describe('list of cards', () => {
  it('is a table or an album', async () => {
    open('');
    const { user } = renderPage('cardList');
    expect(screen.getAllByRole('row')[2]).toHaveTextContent(
      /Geezard.*No limit/,
    );
    await user.click(button('Album'));
    expect(screen.queryByRole('table')).toBeNull();
    expect(button('Geezard')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '')).toMatchObject({
      cards: 'album',
    });
  });

  it('shows the first card of the game, whose number is 0', () => {
    open('#card-0');
    renderPage('cardList');
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(
      'Geezard',
    );
    expect(panel('Data of the card')).toHaveTextContent('players can use');
  });

  it('shows how to get a card from the Queen of Cards', () => {
    open('#card-100');
    renderPage('cardList');
    expect(panel('Data of the card')).toHaveTextContent(
      'must win the MiniMog Card from you',
    );
  });

  it('shows that a card is the reward of a side quest, with a link to it', () => {
    open('#card-81');
    renderPage('cardList');
    const data = panel('Data of the card');
    expect(data).toHaveTextContent('the reward of a side quest');
    expect(data).not.toHaveTextContent('600 gil');
    expect(
      within(data).getByRole('link', { name: 'Show the chocobo quest' }),
    ).toHaveAttribute('href', PATHS.en.chocobo);
  });

  it('hides the cards that come later, until the user shows one', async () => {
    open('#card-96', { story: 0, spoilers: false });
    const { user } = renderPage('cardList');
    const details = () => screen.getByRole('heading', { level: 3 });
    expect(details()).toHaveTextContent('Hidden card');
    await user.click(within(details()).getByRole('button'));
    expect(details()).not.toHaveTextContent('Hidden card');
  });
});

describe('list of card players', () => {
  it('has filters', async () => {
    open('');
    const { user } = renderPage('playerList');
    const rows = () => document.querySelectorAll('tr[data-name]').length;
    expect(rows()).toBe(PLAYERS.length);
    await user.click(button(/^With a unique card/));
    expect(rows()).toBeLessThan(PLAYERS.length);
  });

  it('shows a player, with links to the unique card and to the zone', () => {
    open(`#player-${siren?.number}`);
    renderPage('playerList');
    const details = within(panel('Data of the player'));
    expect(details.getByRole('link', { name: /Siren/ })).toHaveAttribute(
      'href',
      '/en/triple-triad/cards#card-85',
    );
    expect(details.getByRole('button', { name: 'One' })).toBeInTheDocument();
  });

  it('shows the name that the game gives to a player', () => {
    const piet = PLAYERS.find(({ name }) => name === 'piet');
    open(`#player-${piet?.number}`);
    renderPage('playerList');
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(
      /^Piet, /,
    );
  });

  it('opens the 3D model of a player, and keeps the selection of the list', async () => {
    open('');
    const { user } = renderPage('playerList');
    const [picture] = screen.getAllByRole('button', {
      name: /^Show the 3D model of/,
    });
    await user.click(picture);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(document.querySelector('th [aria-pressed="true"]')).toBeNull();
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens all the cards of a player', async () => {
    open(`#player-${siren?.number}`);
    const { user } = renderPage('playerList');
    await user.click(button(/^Show the \d+ cards$/));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getAllByRole('link').length).toBeGreaterThan(11);
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the solver with the player as the opponent, and keeps the hand of the user', async () => {
    vi.stubGlobal(
      'Worker',
      class {
        postMessage() {}
        terminate() {}
      },
    );
    const [first] = PLAYERS;
    hands.value = {
      player: [20, 23, 30, 33, 14],
      rival: [0, 1, null, null, null],
    };
    rivalPlayer.value = first.number;
    match.holdCard({
      id: 20,
      owner: 'player',
      from: null,
      slot: slotName('player', 0),
    });
    match.placeCard(0);
    open(`#player-${siren?.number}`);
    const { user } = renderPage('playerList');
    await user.click(
      screen.getByRole('link', { name: 'Solve a match against them' }),
    );
    expect(window.location.pathname).toBe('/en/triple-triad/solver');
    expect(rivalPlayer.value).toBe(siren?.number);
    expect(hands.value.player).toEqual([20, 23, 30, 33, 14]);
    expect(hands.value.rival).not.toContain(0);
    expect(match.board.value.some(({ card }) => card)).toBe(false);
  });

  it('hides the players that come later', () => {
    const later = PLAYERS.find(({ periods }) => periods[0][0] > 1000);
    open(`#player-${later?.number}`, { story: 0, spoilers: false });
    renderPage('playerList');
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(
      'Hidden player',
    );
    expect(screen.queryByRole('link', { name: 'Show the zone' })).toBeNull();
  });

  it('marks the unique card of a hidden player as hidden', () => {
    open('', { story: 0, spoilers: false });
    renderPage('playerList');
    const cardOf = (hasCard: boolean) => {
      const player = PLAYERS.find(
        ({ card, periods }) =>
          periods[0][0] > 1000 && (card !== undefined) === hasCard,
      );
      return document.querySelector(
        `[data-name="${player?.number}"] [data-column="unique"]`,
      );
    };
    expect(cardOf(true)).toHaveTextContent('Hidden card');
    expect(cardOf(false)).toHaveTextContent('–');
  });
});
