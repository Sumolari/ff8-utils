import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/preact';
import { beforeEach, expect, it, vi } from 'vitest';
import { PLAYERS, uniqueCardOf } from '@/logic/card-players';
import { certainCardOf, type Job, runJob } from '@/logic/solver';
import { Element } from '@/models/element';
import {
  goal,
  hands,
  importMatch,
  isOpen,
  leastScore,
  match,
  removeFromHand,
  rivalPlayer,
  selectPlayer,
  slotName,
  solverStep,
  starter,
  tradeRule,
  undoRematch,
} from '@/state/solver';
import { renderPage } from '@/test/render';

beforeEach(() => {
  vi.stubGlobal(
    'Worker',
    class {
      onmessage?: (event: { data: unknown }) => void;
      timer?: ReturnType<typeof setTimeout>;
      postMessage(job: Job) {
        this.timer = setTimeout(() => this.onmessage?.({ data: runJob(job) }));
      }
      terminate() {
        clearTimeout(this.timer);
      }
    },
  );
});

const cardButton = (id: number) =>
  document.querySelector(`button[data-card="${id}"]`) as HTMLElement;
const slots = (name: string) =>
  within(screen.getByRole('region', { name })).getAllByRole('button');

it('does not repeat a unique card, but repeats the other ones', async () => {
  renderPage('solver');
  fireEvent.click(cardButton(109));
  fireEvent.click(cardButton(109));
  fireEvent.click(cardButton(20));
  fireEvent.click(cardButton(20));
  expect(hands.value.player).toEqual([109, 20, 20, null, null]);
  expect(cardButton(109)).toHaveAttribute('aria-disabled', 'true');
  expect(cardButton(20)).not.toHaveAttribute('aria-disabled');
  removeFromHand(slotName('player', 0));
  await waitFor(() =>
    expect(cardButton(109)).not.toHaveAttribute('aria-disabled'),
  );
  fireEvent.click(cardButton(109));
  expect(slots('Your cards')[0]).toHaveAccessibleName(/^Card 1\. Squall/);
});

it('solves a match and follows it on the board', async () => {
  renderPage('solver');
  const select = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }));
  select("Opponent's cards");
  for (const id of [0, 1, 2, 3, 4]) fireEvent.click(cardButton(id));
  select('Your cards');
  // The search is short after some plays.
  for (const id of [109, 108, 105, 102]) fireEvent.click(cardButton(id));
  for (const [index, cell] of [0, 8, 2, 6].entries()) {
    const owner = index % 2 ? 'rival' : 'player';
    const slot = Math.floor(index / 2);
    const id = hands.value[owner][slot] as number;
    match.holdCard({ id, owner, from: null, slot: slotName(owner, slot) });
    match.placeCard(cell);
  }
  fireEvent.click(cardButton(100));
  await waitFor(() => screen.getByText('You can always win'), {
    timeout: 5000,
  });
  fireEvent.click(screen.getByRole('button', { name: 'Make this play' }));
  expect(hands.value.player).toContain(109);
  await waitFor(() => screen.getByText(/Turn of the opponent/), {
    timeout: 5000,
  });
  expect(
    screen.getByRole('button', { name: 'The opponent starts' }),
  ).toBeDisabled();
});

it('numbers the next plays only against a player with certain answers', async () => {
  renderPage('solver');
  const DOBE = 121;
  act(() => {
    selectPlayer(DOBE);
    hands.value = {
      player: [109, 108, 105, 102, 100],
      rival: [0, 1, 2, 3, 4],
    };
    for (const [index, cell] of [0, 8, 2, 6].entries()) {
      const owner = index % 2 ? 'rival' : 'player';
      const slot = Math.floor(index / 2);
      const id = hands.value[owner][slot] as number;
      match.holdCard({ id, owner, from: null, slot: slotName(owner, slot) });
      match.placeCard(cell);
    }
  });
  const numbered = () =>
    screen
      .queryAllByRole('button', { name: /Play \d/ })
      .map((button) => button.textContent?.match(/Play (\d)/)?.[1])
      .sort();
  // Each number is on a card and on a cell.
  await waitFor(
    () =>
      expect(numbered()).toEqual(
        [1, 1, 2, 2, 3, 3, 4, 4, 5, 5].map((number) => String(number)),
      ),
    { timeout: 5000 },
  );
  const cells = within(screen.getByRole('list', { name: 'Board' }));
  expect(
    cells.getByRole('button', { name: /Play 2\. Opponent\. \w/ }),
  ).toBeVisible();
  expect(
    cells.getAllByRole('button', { name: /Play \d\. You\./ }),
  ).toHaveLength(3);
  act(() => selectPlayer(null));
  await waitFor(() => screen.getByText('You can always win'), {
    timeout: 5000,
  });
  expect(numbered()).toEqual([]);
});

it('uses the trade rule and the wanted card as the goal', async () => {
  renderPage('solver');
  const press = (name: string, group = 'Trade rule') =>
    fireEvent.click(
      within(screen.getByRole('group', { name: group })).getByRole('button', {
        name,
      }),
    );
  press('Direct');
  expect(screen.getByText(/add it to the opponent's hand/)).toBeVisible();
  const board = [
    ['player', 109, 0],
    ['rival', 0, 8],
    ['player', 108, 2],
    ['rival', 1, 6],
  ] as const;
  act(() => {
    hands.value = {
      player: [109, 108, 105, 102, 100],
      rival: [0, 1, 2, 3, 4],
    };
    for (const [owner, id, cell] of board) {
      const slot = slotName(owner, hands.value[owner].indexOf(id));
      match.holdCard({ id, owner, from: null, slot });
      match.placeCard(cell);
    }
  });
  expect(goal.value).toEqual({ score: 6, kept: { cells: [0, 2] } });
  press('Red Bat', 'Card to win');
  expect(goal.value?.kept).toEqual({ cells: [0, 2], rivalCard: 1 });
  expect(slots("Opponent's cards")[3]).toHaveAccessibleName(/Card to win/);
  press('Funguar', 'Card to win');
  expect(goal.value?.kept).toEqual({ cells: [0, 2, 6] });
  expect(screen.getByText(/^Goal: win Funguar/)).toBeVisible();
  await waitFor(() => screen.getByText('You can always reach the goal'), {
    timeout: 5000,
  });
  press('Diff');
  expect(goal.value).toBeUndefined();
  press('4', 'Cards to win');
  expect(goal.value).toEqual({ score: 7 });
  expect(screen.getByText(/7–3/)).toBeVisible();
  press('All');
  expect(goal.value).toBeUndefined();
});

it('tells if the user reached the goal', () => {
  renderPage('solver');
  act(() => {
    tradeRule.value = 'direct';
    hands.value = { player: [0, 0, 0, 0, 0], rival: [1, 1, 1, 1, 1] };
    match.loadBoard(
      Array.from({ length: 9 }, (_, cell) => {
        const playedBy = cell % 2 ? 'rival' : 'player';
        const owner = cell === 1 ? 'player' : playedBy;
        return { card: { id: cell % 2, owner, playedBy } };
      }),
    );
  });
  expect(screen.getByText('You won')).toBeVisible();
  expect(screen.getByText('You reached the goal.')).toBeVisible();
  act(() => {
    tradeRule.value = 'diff';
    leastScore.value = 8;
  });
  expect(screen.getByText('You did not reach the goal.')).toBeVisible();
});

it('puts the certain card of a player in the hand of the rival', () => {
  renderPage('solver');
  const player = PLAYERS.find((entry) => certainCardOf(entry) !== undefined);
  if (!player) throw new Error('no player');
  selectPlayer(player.number);
  expect(hands.value.rival[0]).toBe(certainCardOf(player));
  selectPlayer(null);
  expect(hands.value.rival[0]).toBeNull();
});

it('empties only the hand of the rival, and keeps the cards on the board', () => {
  renderPage('solver');
  act(() => {
    hands.value = {
      player: [20, 23, 30, 33, 14],
      rival: [0, 1, 2, null, null],
    };
    for (const [owner, id, cell] of [
      ['player', 20, 0],
      ['rival', 1, 8],
    ] as const) {
      const slot = slotName(owner, hands.value[owner].indexOf(id));
      match.holdCard({ id, owner, from: null, slot });
      match.placeCard(cell);
    }
  });
  const button = screen.getByRole('button', {
    name: "Empty the opponent's hand",
  });
  fireEvent.click(button);
  expect(hands.value.player).toEqual([20, 23, 30, 33, 14]);
  expect(hands.value.rival).toEqual([null, 1, null, null, null]);
  expect(match.board.value[8].card?.id).toBe(1);
  expect(button).toBeDisabled();
});

it('clears the elements, and keeps the cards on the board', () => {
  renderPage('solver');
  const name = 'Clear the elements';
  expect(screen.getByRole('button', { name })).toBeDisabled();
  act(() => {
    match.setBoardRule('elemental', true);
    match.setElement(4, Element.fire);
    match.holdCard({ id: 20, owner: 'player', from: null });
    hands.value = { ...hands.value, player: [20, null, null, null, null] };
    match.placeCard(0);
  });
  fireEvent.click(screen.getByRole('button', { name }));
  expect(match.board.value.some(({ element }) => element)).toBe(false);
  expect(match.board.value[0].card?.id).toBe(20);
  expect(screen.getByRole('button', { name })).toBeDisabled();
  act(() => match.undo());
  expect(match.board.value[4].element).toBe(Element.fire);
});

it('disables the actions that would change nothing', () => {
  renderPage('solver');
  const names = ['Undo', "Empty the opponent's hand", 'Empty the hands'];
  const enabled = () =>
    names.filter(
      (name) =>
        !screen.getByRole<HTMLButtonElement>('button', { name }).disabled,
    );
  expect(enabled()).toEqual([]);
  fireEvent.click(cardButton(20));
  expect(enabled()).toEqual(['Empty the hands']);
  act(() => {
    match.holdCard({
      id: 20,
      owner: 'player',
      from: null,
      slot: slotName('player', 0),
    });
    match.placeCard(0);
  });
  expect(enabled()).toEqual(['Undo', 'Empty the hands']);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(enabled()).toEqual(['Empty the hands']);
  fireEvent.click(screen.getByRole('button', { name: 'Empty the hands' }));
  expect(enabled()).toEqual([]);
});

it('finds a player by its unique card', async () => {
  const { user } = renderPage('solver');
  await user.click(screen.getByRole('button', { name: /Any player/ }));
  await user.type(screen.getByRole('combobox'), 'zell');
  const options = screen.getAllByRole('option');
  expect(options.length).toBeLessThan(10);
  expect(options[0]).toHaveTextContent(/Zell/);
  await user.keyboard('{Enter}');
  expect(rivalPlayer.value).not.toBeNull();
  await user.click(screen.getByRole('button', { name: /^Opponent ?[A-Z]/ }));
  const field = screen.getByRole('combobox');
  await user.type(field, 'xxxx');
  expect(screen.getByText('No player matches.')).toBeInTheDocument();
  const clear = screen.getByRole('button', { name: 'Clear the search' });
  await user.click(clear);
  expect(field).toHaveValue('');
  expect(field).toHaveFocus();
  expect(clear).not.toBeInTheDocument();
});

it('makes the cards that the selected player does not have dark', () => {
  renderPage('solver');
  const player = PLAYERS.find(
    (entry) => !entry.levels.includes(10) && uniqueCardOf(entry) !== 109,
  );
  if (!player) throw new Error('no player');
  act(() => selectPlayer(player.number));
  expect(cardButton(109)).not.toHaveAttribute('data-dim');
  act(() => {
    match.nextOwner.value = 'rival';
  });
  expect(cardButton(109)).toHaveAttribute('data-dim');
  expect(cardButton(109)).not.toHaveAttribute('aria-disabled');
});

const onPhone = () =>
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: media === '(width < 700px)',
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));
const waitForPlay = () =>
  waitFor(
    () =>
      expect(
        screen.getByRole('button', { name: 'Make this play' }),
      ).toBeEnabled(),
    { timeout: 10_000 },
  );

it('has the steps of the game on a phone', async () => {
  onPhone();
  renderPage('solver');
  fireEvent.click(screen.getByLabelText('Plus'));
  press('Next: Cards');
  for (const id of [109, 108, 105, 102, 100]) fireEvent.click(cardButton(id));
  expect(hands.value.player).toEqual([109, 108, 105, 102, 100]);
  press('Next: Opponent');
  for (const id of [0, 1, 2, 3]) fireEvent.click(cardButton(id));
  expect(hands.value.rival).toEqual([0, 1, 2, 3, null]);
  press("Empty: Opponent's cards");
  expect(hands.value.rival).toEqual([null, null, null, null, null]);
  press('Start the match');
  act(() => {
    // The search is short after some plays.
    for (const [owner, id, cell] of [
      ['player', 109, 0],
      ['rival', 0, 8],
      ['player', 108, 2],
      ['rival', 1, 6],
      ['player', 105, 4],
    ] as const) {
      match.holdCard({ id, owner, from: null });
      match.placeCard(cell);
    }
  });
  press('Card of the opponent');
  fireEvent.click(cardButton(2));
  expect(screen.getByText('Select its cell on the board.')).toBeVisible();
  press('Choose another');
  fireEvent.click(cardButton(3));
  press(/^Row 1, column 2/);
  expect(hands.value.rival).toEqual([0, 1, 3, null, null]);
  await waitForPlay();
  const cells = within(screen.getByRole('list', { name: 'Board' }));
  await waitFor(() =>
    expect(
      cells.getAllByRole('button', { name: /Play [13]\. You\./ }),
    ).toHaveLength(2),
  );

  press('Rematch player');
  expect(hands.value.player).toEqual([109, 108, 105, 102, 100]);
  expect(hands.value.rival).toEqual([null, null, null, null, null]);
  expect(match.board.value.every(({ card }) => !card)).toBe(true);
  expect(screen.getByLabelText('Plus')).toBeChecked();
  act(() => match.setBoardRule('plus', false));
  press('Undo');
  expect(hands.value.rival).toEqual([0, 1, 3, null, null]);
  expect(match.board.value[1].card?.id).toBe(3);
  expect(match.boardRules.value.has('plus')).toBe(true);
  press('Undo');
  expect(match.board.value[1].card).toBeUndefined();
});

it('makes a play from the details on a phone, and ends with a rematch', async () => {
  onPhone();
  renderPage('solver');
  act(() => {
    hands.value = { player: [0, 0, 0, 0, 0], rival: [1, 1, 1, 1, 1] };
    match.loadBoard(
      Array.from({ length: 9 }, (_, cell) => {
        if (cell === 8) return {};
        const playedBy = cell % 2 ? 'rival' : 'player';
        return { card: { id: cell % 2, owner: 'player', playedBy } };
      }),
    );
    solverStep.value = 'play';
  });
  await waitForPlay();
  press('Details');
  const dialog = screen.getByRole('dialog', { name: 'Solution' });
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Make this play' }),
  );
  expect(dialog).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'You won' })).toBeVisible();
  press('Rematch player');
  expect(undoRematch.value).not.toBeNull();
  act(() => {
    match.holdCard({ id: 0, owner: 'player', from: null });
    match.placeCard(0);
  });
  // After the first play, the match before it is not necessary.
  expect(undoRematch.value).toBeNull();
});

it('knows that the opponent sees the cards when the rule Open is active', () => {
  const dollet = PLAYERS.find(({ scene }) => scene === 'dopub_2');
  if (!dollet) throw new Error('no player');
  onPhone();
  renderPage('solver');
  act(() => selectPlayer(dollet.number));
  const open = screen.getByLabelText('Open');
  expect(open).not.toBeChecked();
  const seen = {
    cells: Array.from({ length: 9 }, () => ({})),
    hands: { player: [107, 106, 105, 103, 108], rival: [32, 35, 43, 8, 34] },
  };
  act(() => importMatch(seen));
  expect(isOpen.value).toBe(true);
  act(() =>
    importMatch({
      ...seen,
      hands: { ...seen.hands, rival: [32, null, null, null, null] },
    }),
  );
  expect(isOpen.value).toBe(false);
});

it('tells that the plays of a player are partly random', () => {
  renderPage('solver');
  const select = (name: string) => {
    const player = PLAYERS.find(({ scene }) => scene === name);
    if (!player) throw new Error('no player');
    selectPlayer(player.number);
    isOpen.value = true;
  };
  const note = () => screen.queryByText(/partly at random/);
  act(() => {
    hands.value = {
      player: [108, 107, 106, 105, 103],
      rival: [32, 35, 43, 8, 34],
    };
    select('glhtl1');
  });
  expect(note()).toBeVisible();
  act(() => select('dopub_2'));
  expect(note()).toBeNull();
  // Without the rule Open, the player guesses the cards of the user.
  act(() => {
    isOpen.value = false;
  });
  expect(note()).toBeVisible();
});

it('shows the play of the opponent if it can make only one', async () => {
  const showLast = (rival: number[]) =>
    act(() => {
      starter.value = 'rival';
      hands.value = { player: [0, 0, 0, 0, 0], rival };
      match.loadBoard(
        Array.from({ length: 9 }, (_, cell) => {
          if (cell === 8) return {};
          const playedBy = cell % 2 ? 'player' : 'rival';
          return { card: { id: cell % 2 ? 0 : 1, owner: playedBy, playedBy } };
        }),
      );
    });
  renderPage('solver');
  showLast([1, 1, 1, 1, 34]);
  const cells = within(screen.getByRole('list', { name: 'Board' }));
  await waitFor(() =>
    expect(
      cells.getByRole('button', { name: /Play 1\. Opponent\./ }),
    ).toBeVisible(),
  );
});
