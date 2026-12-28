import { expect, it } from 'vitest';
import { cardOf } from './cards';
import { isPossible, matchFrom, type SeenMatch } from './match-import';

const [mine, rival] = ['player', 'rival'] as const;
const cardsOn = (
  ...cards: [cell: number, id: number, owner: typeof mine | typeof rival][]
) => {
  const cells: SeenMatch['cells'] = Array.from({ length: 9 }, () => ({}));
  for (const [cell, id, owner] of cards) cells[cell] = { card: { id, owner } };
  return cells;
};

it('puts the played cards in the hands of the players', () => {
  const seen: SeenMatch = {
    cells: cardsOn([0, 10, mine], [1, 11, mine], [4, 12, mine]),
    hands: { player: [1, 2, 3], rival: [null, null, null, 7] },
    turn: rival,
  };
  const match = matchFrom(seen);
  // The user captured one of the three cards.
  expect(match?.hands.player).toEqual([10, 11, 1, 2, 3]);
  expect(match?.hands.rival).toEqual([12, null, null, null, 7]);
  expect(match?.board[4].card).toEqual({
    id: 12,
    owner: mine,
    playedBy: rival,
  });
  // The player with fewer cards started, and the arrow does not change it.
  expect(match?.starter).toBe(mine);
});

it('uses the arrow when the hands have the same number of cards', () => {
  const seen: SeenMatch = {
    cells: cardsOn([0, 10, mine], [1, 11, rival]),
    hands: { player: [1, 2, 3, 4], rival: [5, 6, 7, 8] },
  };
  expect(matchFrom(seen)?.starter).toBe(mine);
  expect(matchFrom({ ...seen, turn: rival })?.starter).toBe(rival);
});

it('does not import a match without all its cards', () => {
  const seen: SeenMatch = {
    cells: cardsOn([0, 10, mine]),
    hands: { player: [1, 2, 3, 4], rival: [5, 6, 7, 8] },
  };
  expect(isPossible(seen)).toBe(false);
  expect(matchFrom(seen)).toBeNull();
});

it('knows a card face down if the rival always has it', () => {
  const seen: SeenMatch = {
    cells: cardsOn(),
    hands: {
      player: [1, 2, 3, 4, 5],
      rival: [null, null, null, null, null],
    },
  };
  expect(matchFrom(seen, 85)?.hands.rival).toEqual([
    85,
    null,
    null,
    null,
    null,
  ]);
});

it('puts an element below a card whose numbers change', () => {
  const cells = cardsOn([0, 59, mine], [1, 63, rival]);
  cells[0].mark = 1;
  cells[1].mark = -1;
  const board = matchFrom({
    cells,
    hands: { player: [1, 2, 3, 4], rival: [5, 6, 7, 8] },
  })?.board;
  expect(board?.[0].element).toBe(cardOf(59).element);
  expect(board?.[1].element).toBeDefined();
  expect(board?.[1].element).not.toBe(cardOf(63).element);
});
