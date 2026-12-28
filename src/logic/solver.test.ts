import { describe, expect, it } from 'vitest';
import { type Board, EMPTY_BOARD, type Owner, playCard } from './arena';
import { CARD_AI, PLAYERS, uniqueCardOf } from './card-players';
import { cardOf } from './cards';
import {
  certainCardOf,
  deckOf,
  duelOf,
  type Match,
  type Progress,
  runJob,
  type Solution,
  solveMatch,
} from './solver';
import { createEngine } from './solver-engine';

const SQUALL = 109;
const STRONG = [109, 108, 105, 102, 100];
const WEAK = [0, 1, 2, 3, 4];

const solve = async (match: Partial<Match>) => {
  const solutions: Solution[] = [];
  await solveMatch(
    {
      rules: [],
      elements: Array(9).fill(undefined),
      hand: STRONG,
      rivalHand: [],
      unknown: 5 - (match.rivalHand?.length ?? 0),
      board: [],
      isUserFirst: true,
      levels: [1],
      ...match,
    },
    async (job) => runJob(job),
    (solution) => solutions.push(solution),
    { most: 60 },
  );
  return solutions;
};

describe('solveMatch', () => {
  it('finds a certain victory against a known hand', async () => {
    const [solution] = await solve({ rivalHand: WEAK });
    expect(solution).toMatchObject({ kind: 'sure', share: 1, isFinal: true });
    expect(solution.ways).toHaveLength(1);
    const { steps } = solution.ways[0];
    expect(steps).toHaveLength(5);
    expect(new Set(steps.map(({ card }) => card)).size).toBe(5);
    expect(new Set(steps.map(({ cell }) => cell)).size).toBe(5);
  });

  it('proves a victory against all the hands of a level', async () => {
    const solutions = await solve({
      hand: STRONG.slice(1),
      unknown: 4,
      board: [
        { id: SQUALL, isUser: true, cell: 0 },
        { id: 0, isUser: false, cell: 8 },
      ],
    });
    expect(solutions.at(-1)?.kind).toBe('sure');
  });

  it('gives several ways if the victory is not certain', async () => {
    const solution = (
      await solve({
        hand: [20, 25, 30, 35],
        unknown: 4,
        levels: [2, 3],
        board: [
          { id: 40, isUser: true, cell: 0 },
          { id: 12, isUser: false, cell: 8 },
        ],
      })
    ).at(-1);
    expect(solution?.kind).toBe('chance');
    expect(solution?.ways).toHaveLength(3);
    const shares = solution?.ways.map(({ share }) => share) ?? [];
    expect(shares).toEqual(shares.toSorted((a, b) => b - a));
    expect(shares[0]).toBeLessThan(1);
  });

  it('needs a mistake of a rival with better cards', async () => {
    const [solution] = await solve({
      hand: WEAK.slice(2),
      rivalHand: STRONG.slice(2),
      board: [0, 2, 6, 8].map((cell) => ({
        id: cell < 5 ? 0 : SQUALL,
        isUser: cell < 5,
        cell,
      })),
    });
    expect(solution.kind).toBe('mistake');
  });

  it('knows that a lost match is impossible to win', async () => {
    const [solution] = await solve({
      hand: [0],
      rivalHand: [],
      unknown: 1,
      isUserFirst: true,
      board: Array.from({ length: 8 }, (_, cell) => ({
        id: SQUALL,
        isUser: false,
        cell,
      })),
    });
    expect(solution).toMatchObject({ kind: 'impossible', ways: [] });
  });
});

describe('solveMatch against a player of the game', () => {
  const duel = (profile: [number, number], ownHand: number[]) => ({
    profiles: [profile],
    isOpen: true,
    ownHand,
  });

  it('gives a sequence that wins against a player with fixed answers', async () => {
    const hand = [5, 9, 14, 20, 23];
    const rivalHand = [12, 18, 21, 30, 33];
    const solutions = await solve({
      hand,
      rivalHand,
      duel: duel([1, 0], hand),
    });
    const solution = solutions.at(-1);
    expect(solution).toMatchObject({
      kind: 'sure',
      isDuel: true,
      isExact: true,
    });
    const engine = createEngine({
      rules: { same: false, plus: false, sameWall: false, elemental: false },
      elements: Array(9).fill(undefined),
      hand: hand.map(cardOf),
      rivalHand: rivalHand.map(cardOf),
      pool: [],
      unknown: 0,
      board: [],
      isUserFirst: true,
    });
    let board: Board = EMPTY_BOARD;
    const steps = solution?.ways[0].steps ?? [];
    expect(steps).toHaveLength(5);
    const put = (id: number, cell: number, owner: Owner) => {
      board = playCard(board, cell, { id, owner }, new Set()).board;
    };
    const walk = (index: number, position = engine.start): void => {
      const step = steps[index];
      put(hand[step.card], step.cell, 'player');
      engine.after(step, position, (next) => {
        if (index === 4) return;
        const answer = engine.answer(next, {
          depth: CARD_AI.search[1][8 - next.ply],
          weights: CARD_AI.strategy[0],
          random: () => 0,
        });
        put(rivalHand[answer.card], answer.cell, 'rival');
        engine.after(answer, next, (after) => walk(index + 1, after));
      });
    };
    walk(0);
    const own = board.filter(({ card }) => card?.owner === 'player');
    expect(own.length).toBeGreaterThan(5);
  });

  it('knows that the player with fixed answers always wins', async () => {
    const hand = WEAK.slice(3);
    const solutions = await solve({
      hand,
      rivalHand: STRONG.slice(3),
      board: [0, 2, 6, 8, 4].map((cell) => ({
        id: SQUALL,
        isUser: false,
        cell,
      })),
      isUserFirst: false,
      duel: duel([7, 0], [...hand, SQUALL, SQUALL, SQUALL]),
    });
    expect(solutions.at(-1)?.kind).toMatch(/lost|impossible/);
  });

  it('gives a plan when the preferences of the player are random', async () => {
    const strategy = CARD_AI.strategy.findIndex((entry) => entry.randomness);
    const hand = [14, 20, 23];
    const solutions = await solve({
      hand,
      rivalHand: [11, 21, 33],
      unknown: 0,
      board: [0, 2, 6, 8].map((cell) => ({ id: 12, isUser: cell > 4, cell })),
      duel: duel([3, strategy], [...hand, 12, 12]),
    });
    expect(solutions.at(-1)?.isFinal).toBe(true);
  });
});

describe('deckOf', () => {
  it('does not give a card of the user to the rival', () => {
    const player = PLAYERS.find(
      (entry) =>
        uniqueCardOf(entry) !== undefined && certainCardOf(entry) === undefined,
    );
    const id = player && uniqueCardOf(player);
    expect(deckOf(player, []).unique?.id).toBe(id);
    expect(deckOf(player, [id as number]).unique).toBeUndefined();
  });
});

it('gives the margin and the number of the matches', async () => {
  const player = PLAYERS.find(
    ({ profiles }) => CARD_AI.strategy[profiles[0][1]].randomness,
  ) as (typeof PLAYERS)[number];
  const hand = [14, 20];
  const steps: Progress[] = [];
  const solutions: Solution[] = [];
  await solveMatch(
    {
      ...deckOf(player, hand),
      duel: duelOf(player, [...hand, 12, 12, 12]),
      rules: [],
      elements: Array(9).fill(undefined),
      hand,
      rivalHand: [],
      unknown: 2,
      board: [0, 2, 4, 6, 8].map((cell) => ({
        id: 12,
        isUser: cell > 3,
        cell,
      })),
      isUserFirst: false,
    },
    async (job) => runJob(job),
    (solution) => solutions.push(solution),
    { most: 100, onProgress: (progress) => steps.push(progress) },
  );
  const last = steps.at(-1);
  expect(last?.done).toBeGreaterThan(0);
  expect(last?.total).toBeGreaterThan(100);
  expect(solutions.at(-1)?.margin).toBeGreaterThan(0);
  expect(solutions.at(-1)?.isRough).toBeFalsy();
});
