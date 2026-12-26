import { describe, expect, it } from 'vitest';
import { PLAYERS, uniqueCardOf } from './card-players';
import {
  certainCardOf,
  deckOf,
  type Match,
  runJob,
  type Solution,
  solveMatch,
} from './solver';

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
