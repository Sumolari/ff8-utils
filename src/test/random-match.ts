import type { BoardRule } from '@/logic/arena';
import { PLAYERS } from '@/logic/card-players';
import { deckOf, duelOf, type Match } from '@/logic/solver';
import type { Goal } from '@/logic/solver-engine';
import { ALL_ELEMENTS } from '@/models/element';

const RULES: BoardRule[] = ['same', 'plus', 'sameWall', 'elemental'];

/** A match against a random player, with random rules, and some cards on the board. */
export const createRandomMatch = (random: () => number, filled: number) => {
  const under = (count: number) => Math.floor(random() * count);
  const player = PLAYERS[under(PLAYERS.length)];
  const ownHand = Array.from({ length: 5 }, () => under(110));
  const isUserFirst = under(2) === 0;
  const played = isUserFirst ? Math.ceil(filled / 2) : Math.floor(filled / 2);
  const cells = Array.from({ length: 9 }, (_, cell) => cell)
    .map((cell) => ({ cell, order: random() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ cell }) => cell);
  const duel = duelOf(player, ownHand);
  const count = 5 - filled + played;
  // The user can want only a card of the rival that it knows.
  const rivalHand = count && under(2) ? [under(77)] : [];
  const board = cells
    .slice(0, filled)
    .map((cell) => ({ id: under(110), isUser: under(2) > 0, cell }));
  const goals: (Goal | undefined)[] = [
    undefined,
    { score: 7 + under(2) },
    {
      score: 6,
      kept: {
        cells: cells.slice(0, filled).filter(() => under(3) === 0),
        rivalCard: rivalHand.length ? 0 : undefined,
      },
    },
  ];
  const match: Match = {
    ...deckOf(player, ownHand),
    duel,
    rules: RULES.filter(() => under(2)),
    elements: cells.map(() =>
      under(3) ? undefined : ALL_ELEMENTS[under(ALL_ELEMENTS.length)],
    ),
    hand: ownHand.slice(played),
    rivalHand,
    unknown: count - rivalHand.length,
    board,
    isUserFirst,
    goal: goals[under(goals.length)],
  };
  const isUserTurn = (filled % 2 === 0) === isUserFirst;
  const first = isUserTurn
    ? { card: under(match.hand.length), cell: cells[filled] }
    : null;
  return { duel, first, match };
};
