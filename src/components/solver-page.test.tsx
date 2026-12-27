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
import {
  hands,
  match,
  removeFromHand,
  rivalPlayer,
  selectPlayer,
  slotName,
} from '@/state/solver';
import { renderPage } from '@/test/render';

beforeEach(() => {
  vi.stubGlobal(
    'Worker',
    class {
      onmessage?: (event: { data: unknown }) => void;
      postMessage(job: Job) {
        setTimeout(() => this.onmessage?.({ data: runJob(job) }));
      }
      terminate() {}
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

it('puts the certain card of a player in the hand of the rival', () => {
  renderPage('solver');
  const player = PLAYERS.find((entry) => certainCardOf(entry) !== undefined);
  if (!player) throw new Error('no player');
  selectPlayer(player.number);
  expect(hands.value.rival[0]).toBe(certainCardOf(player));
  selectPlayer(null);
  expect(hands.value.rival[0]).toBeNull();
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
  await user.type(screen.getByRole('combobox'), 'xxxx');
  expect(screen.getByText('No player matches.')).toBeInTheDocument();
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
