import { describe, expect, it } from 'vitest';
import { Element } from '@/models/element';
import { type Board, EMPTY_BOARD, type Owner, playCard } from './arena';
import { CARD_AI, PLAYERS, uniqueCardOf } from './card-players';
import { cardOf } from './cards';
import {
  certainCardOf,
  deckOf,
  duelOf,
  engineOf,
  type Match,
  type NextPlay,
  type Progress,
  runJob,
  type Solution,
  solveMatch,
} from './solver';
import { createEngine, type Move, type Position } from './solver-engine';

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
    const lowest =
      solution?.ways.map(({ share, margin = 0 }) => share - margin) ?? [];
    expect(lowest).toEqual(lowest.toSorted((a, b) => b - a));
    expect(solution?.share).toBeLessThan(1);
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

describe('solveMatch with the trade rule Direct', () => {
  const HAND = [60, 71, 47, 82, 55];
  const RIVAL_HAND = [12, 48, 21, 30, 33];
  /** Follows the steps of the user against the answers of the engine. */
  const follow = (steps: Move[], isUserFirst: boolean) => {
    const plays: NextPlay[] = [];
    const engine = createEngine({
      rules: { same: false, plus: false, sameWall: false, elemental: false },
      elements: Array(9).fill(undefined),
      hand: HAND.map(cardOf),
      rivalHand: RIVAL_HAND.map(cardOf),
      pool: [],
      unknown: 0,
      board: [],
      isUserFirst,
    });
    let board: Board = EMPTY_BOARD;
    const put = (id: number, cell: number, owner: Owner) => {
      const card = { id, owner, playedBy: owner };
      board = playCard(board, cell, card, new Set()).board;
    };
    const walk = (position: Position, left: Move[]): void => {
      if (position.ply === 9) return;
      const isUser = engine.isUserTurn(position);
      const move = isUser
        ? left[0]
        : engine.answer(position, {
            depth: CARD_AI.search[1][8 - position.ply],
            weights: CARD_AI.strategy[0],
            random: () => 0,
          });
      const { card, cell } = move;
      plays.push({ card, cell, isUser });
      const id = (isUser ? HAND : RIVAL_HAND)[card];
      put(id, move.cell, isUser ? 'player' : 'rival');
      engine.after(move, position, (next) =>
        walk(next, isUser ? left.slice(1) : left),
      );
    };
    walk(engine.start, steps);
    return { cards: board.flatMap(({ card }) => card ?? []), plays };
  };

  it.each(RIVAL_HAND.map((id, rivalCard) => ({ id, rivalCard })))(
    'wins the card $id and loses no card',
    async ({ id, rivalCard }) => {
      const solution = (
        await solve({
          hand: HAND,
          rivalHand: RIVAL_HAND,
          goal: { score: 6, kept: { cells: [], rivalCard } },
          duel: { profiles: [[1, 0]], isOpen: true, ownHand: HAND },
        })
      ).at(-1);
      expect(solution).toMatchObject({ kind: 'sure' });
      const { cards, plays } = follow(solution?.ways[0].steps ?? [], true);
      expect(solution?.sequence).toEqual(plays);
      const own = cards.filter(({ playedBy }) => playedBy === 'player');
      expect(own.map(({ owner }) => owner)).toEqual(Array(5).fill('player'));
      expect(cards.find((card) => card.id === id)?.owner).toBe('player');
    },
  );

  it('gives the plays of the two sides when the rival plays first', async () => {
    const solution = (
      await solve({
        hand: HAND,
        rivalHand: RIVAL_HAND,
        isUserFirst: false,
        goal: { score: 6, kept: { cells: [] } },
        duel: { profiles: [[1, 0]], isOpen: true, ownHand: HAND },
      })
    ).at(-1);
    expect(solution).toMatchObject({ kind: 'sure', ways: [] });
    const sequence = solution?.sequence ?? [];
    expect(sequence).toHaveLength(9);
    const steps = sequence.filter(({ isUser }) => isUser);
    const { cards, plays } = follow(steps, false);
    expect(sequence).toEqual(plays);
    const own = cards.filter(({ playedBy }) => playedBy === 'player');
    expect(own.map(({ owner }) => owner)).toEqual(Array(4).fill('player'));
  });

  it('does not win a card that stays in the hand of the rival', async () => {
    const [solution] = await solve({
      hand: [SQUALL],
      rivalHand: [0],
      unknown: 0,
      board: Array.from({ length: 8 }, (_, cell) => ({
        id: 0,
        isUser: true,
        cell,
      })),
      goal: { score: 6, kept: { cells: [0, 2, 4, 6], rivalCard: 0 } },
    });
    expect(solution.kind).toBe('impossible');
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

it('answers as in a real match against the owner of Kiros', () => {
  // A photo of the game shows the board after these plays, and the last card of each hand.
  const player = PLAYERS.find((entry) => uniqueCardOf(entry) === 100);
  if (!player) throw new Error('no player');
  const hand = [108, 107, 106, 105, 103];
  const played = [
    [108, 0],
    [39, 1],
    [106, 2],
    [15, 3],
    [107, 6],
    [32, 4],
    [103, 8],
    [60, 5],
  ];
  const [[search, strategy]] = player.profiles;
  const answersWith = (rivalHand: number[]) => {
    const match: Match = {
      rules: ['elemental'],
      // biome-ignore format: the cells of the board.
      elements: [
        Element.wind, Element.earth, undefined,
        Element.water, undefined, Element.wind,
        undefined, Element.earth, Element.wind,
      ],
      hand,
      rivalHand,
      unknown: 0,
      board: [],
      isUserFirst: true,
      levels: player.levels,
    };
    const engine = engineOf(match, rivalHand);
    const answers: number[][] = [];
    const follow = (position: Position) => {
      if (position.ply === played.length) return;
      const [id, cell] = played[position.ply];
      const isUser = engine.isUserTurn(position);
      if (!isUser) {
        const move = engine.answer(position, {
          depth: CARD_AI.search[search & 7][8 - position.ply],
          weights: CARD_AI.strategy[strategy],
          random: () => 0,
        });
        answers.push([rivalHand[move.card], move.cell]);
      }
      const card = (isUser ? hand : rivalHand).indexOf(id);
      engine.after({ card, cell }, position, follow);
    };
    follow(engine.start);
    return answers;
  };
  const real = played.filter((_, index) => index % 2);
  expect(answersWith([39, 15, 45, 32, 60])).toEqual(real);
});

describe('the only answers of the rival', () => {
  const queenOf = (scene: string) => {
    const player = PLAYERS.find(
      (entry) => entry.scene === scene && entry.deck === 1,
    );
    if (!player) throw new Error('no player');
    return player;
  };
  const hand = [108, 107, 106, 105, 103];
  const matchWith = (scene: string, isOpen: boolean): Match => {
    const player = queenOf(scene);
    return {
      rules: ['elemental'],
      elements: Array(9).fill(undefined),
      hand,
      rivalHand: [32, 35, 43, 8, 34],
      unknown: 0,
      board: [],
      isUserFirst: true,
      levels: player.levels,
      duel: duelOf(player, hand, isOpen),
    };
  };
  const steps = [0, 4, 8].map((cell, card) => ({ card, cell }));
  const answersOf = (match: Match) =>
    runJob({ kind: 'answers', match, steps }) as Move[];

  it('gives all of them for a player with fixed answers', () => {
    expect(answersOf(matchWith('dopub_2', true)).length).toBeGreaterThan(0);
  });

  it('gives none if the player can make different plays', () => {
    expect(answersOf(matchWith('glhtl1', true))).toEqual([]);
    expect(answersOf(matchWith('dopub_2', false))).toEqual([]);
  });

  it('gives the last play of any rival, because there is only one', () => {
    const last: Match = {
      ...matchWith('glhtl1', true),
      duel: undefined,
      hand: [],
      rivalHand: [34],
      isUserFirst: false,
      board: Array.from({ length: 8 }, (_, cell) => ({
        id: 0,
        isUser: cell % 2 > 0,
        cell,
      })),
    };
    const ask = (match: Match) => runJob({ kind: 'answers', match, steps: [] });
    expect(ask(last)).toEqual([{ card: 0, cell: 8 }]);
    expect(ask({ ...last, rivalHand: [34, 35] })).toEqual([]);
    expect(ask({ ...last, rivalHand: [], unknown: 1 })).toEqual([]);
  });
});
