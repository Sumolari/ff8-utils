import { fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, expect, it, vi } from 'vitest';
import { PLAYERS } from '@/logic/card-players';
import { certainCardOf, type Job, runJob } from '@/logic/solver';
import { hands, match, selectPlayer, slotName } from '@/state/solver';
import { renderPage } from '@/test/render';

beforeEach(() => {
  vi.stubGlobal(
    'Worker',
    class {
      onmessage?: (event: { data: unknown }) => void;
      postMessage(job: Job) {
        queueMicrotask(() => this.onmessage?.({ data: runJob(job) }));
      }
      terminate() {}
    },
  );
});

const cardButton = (id: number) =>
  document.querySelector(`button[data-card="${id}"]`) as HTMLElement;
const slots = (name: string) =>
  within(screen.getByRole('region', { name })).getAllByRole('button');

it('does not repeat a unique card, but repeats the other ones', () => {
  renderPage('solver');
  fireEvent.click(cardButton(109));
  fireEvent.click(cardButton(109));
  fireEvent.click(cardButton(20));
  fireEvent.click(cardButton(20));
  expect(hands.value.player).toEqual([109, 20, 20, null, null]);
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
