import type { Element } from '@/models/element';
import { BOARD_RULES, type BoardRule } from './arena';
import {
  CARD_AI,
  type CardPlayer,
  rulesOf,
  uniqueCardOf,
} from './card-players';
import { CARDS, cardOf, isUnique, levelOfCard, RANDOM_LEVELS } from './cards';
import { gamesOf } from './duel-games';
import {
  createEngine,
  type Engine,
  type EngineMatch,
  type Goal,
  type Move,
  type Position,
  SearchLimit,
} from './solver-engine';
import { createHands, type HandGroup } from './solver-hands';

export const HAND_SIZE = 5;
const CELL_COUNT = 9;
const CARDS_IN_LEVEL = 11;

/** How the selected player thinks. */
export interface Duel {
  profiles: CardPlayer['profiles'];
  /** The rule Open: the player sees the real cards of the user. */
  isOpen: boolean;
  /** The five cards of the user at the start. */
  ownHand: number[];
}
export const duelOf = (
  player: CardPlayer,
  ownHand: number[],
  isOpen = rulesOf(player).includes('open'),
): Duel => ({
  profiles: player.profiles,
  isOpen,
  ownHand,
});

/** The match as the user sees it: the cards of the rival can be unknown. */
export interface Match {
  rules: BoardRule[];
  elements: (Element | undefined)[];
  /** The cards that are not on the board. */
  hand: number[];
  rivalHand: number[];
  /** How many cards of the rival are unknown. */
  unknown: number;
  board: { id: number; isUser: boolean; cell: number }[];
  isUserFirst: boolean;
  /** Without it, the user wants a victory. In the results, a match with the goal counts as won. */
  goal?: Goal;
  /** The levels and the unique card from which the rival takes the unknown cards. */
  levels: number[];
  unique?: { id: number; percent: number };
  /** Without it, the rival is not a player of the game. */
  duel?: Duel;
}

/** The cards that a player can have. Without a player, the rival can have all the cards that are not unique. */
export const deckOf = (
  player: CardPlayer | undefined,
  taken: readonly number[],
): Pick<Match, 'levels' | 'unique'> => {
  if (!player) return { levels: RANDOM_LEVELS };
  const id = uniqueCardOf(player);
  const [smallest, largest] = player.chance;
  const levels = player.levels.filter((level) => RANDOM_LEVELS.includes(level));
  // The user sees a certain card in the hand of the rival, and can remove it.
  if (id === undefined || smallest === 100 || taken.includes(id))
    return { levels };
  return { levels, unique: { id, percent: (smallest + largest) / 2 } };
};

/** The card that the rival has in all its matches. */
export const certainCardOf = (player: CardPlayer) =>
  player.chance[0] === 100 ? uniqueCardOf(player) : undefined;

const deckCards = ({ levels, unique }: Match) => [
  ...CARDS.filter(
    ({ id }) => levels.includes(levelOfCard(id)) && !isUnique(id),
  ).map(({ id }) => id),
  ...(unique ? [unique.id] : []),
];

export const randomFrom = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
/** A seed for `randomFrom`. */
export const seedFrom = (random: Random) => random() * 2 ** 32;
export type Random = () => number;
export const pick = <T>(list: readonly T[], random: Random) =>
  list[Math.floor(random() * list.length)];

/** The game takes a random level and then a random card of that level, without repeated cards. */
export const dealRival = (match: Match, random: Random) => {
  const { levels, rivalHand, unique, unknown } = match;
  const cards = deckCards({ ...match, unique: undefined });
  const byLevel = levels.map((level) =>
    cards.filter((id) => levelOfCard(id) === level),
  );
  const dealt: number[] = [];
  if (unique && unknown && random() * 100 < unique.percent)
    dealt.push(unique.id);
  while (dealt.length < unknown) {
    const id = pick(pick(byLevel, random), random);
    if (!dealt.includes(id) && !rivalHand.includes(id)) dealt.push(id);
  }
  return [...rivalHand, ...dealt];
};

export const engineOf = (match: Match, rivalHand?: number[]): Engine => {
  const input: EngineMatch = {
    rules: Object.fromEntries(
      BOARD_RULES.map((rule) => [rule, match.rules.includes(rule)]),
    ) as Record<BoardRule, boolean>,
    elements: match.elements,
    hand: match.hand.map(cardOf),
    rivalHand: (rivalHand ?? match.rivalHand).map(cardOf),
    pool: rivalHand
      ? []
      : deckCards(match)
          .filter((id) => !match.rivalHand.includes(id))
          .map(cardOf),
    unknown: rivalHand ? 0 : match.unknown,
    board: match.board.map(({ id, ...entry }) => ({
      ...entry,
      card: cardOf(id),
    })),
    isUserFirst: match.isUserFirst,
    goal: match.goal,
    seen: match.duel && CARDS,
  };
  return createEngine(input);
};

export type Job = { match: Match } & (
  | { kind: 'hand'; seed: number; moves: Move[] | null }
  | {
      kind: 'duel';
      seed: number;
      moves: Move[] | null;
      times: number;
      isDeep: boolean;
    }
  | {
      kind: 'race';
      move: Move | null;
      group: number;
      from: number;
      count: number;
      /** The job is for the graphics card. */
      isLarge?: boolean;
    }
  | { kind: 'proof'; move: Move | null; limit: number }
  | { kind: 'luck'; seed: number; moves: Move[] | null; times: number }
  | { kind: 'plan'; seed: number; move: Move; isLucky: boolean }
  /** Without a play, the rival plays now. */
  | { kind: 'sequence'; move: Move | null }
  /** The next plays of the user. It is empty if the rival plays now. */
  | { kind: 'answers'; steps: Move[] }
  | { kind: 'possible'; limit: number }
);
/** One step of a plan: the play, and the share of the answers of the rival after which it works. */
export interface PlanStep extends Move {
  share: number;
}
/** One play of the user or of the rival. `card` is the index in the hand of its owner. */
export interface NextPlay extends Move {
  isUser: boolean;
}
/** The results of some matches. The hands do not all have the same probability. */
export interface Tally {
  games: number;
  wins: number;
  weight: number;
  squares: number;
  /** How many matches the next small job must have. */
  wanted: number;
}
export const EMPTY_TALLY: Tally = {
  games: 0,
  wins: 0,
  weight: 0,
  squares: 0,
  wanted: 1,
};

export interface JobResults {
  /** For each play, does it win against one possible hand? */
  hand: boolean[];
  /** Null: the search did not end. */
  proof: boolean | null;
  luck: number[];
  /** For each play, the share of the matches that the user wins against the selected player. */
  duel: number[];
  race: Tally;
  plan: PlanStep[];
  sequence: NextPlay[];
  answers: Move[];
  possible: boolean;
}

/** The plays of the user from here. If the rival plays now, it is one entry without a play. */
const afterMoves = <T>(
  engine: Engine,
  moves: Move[] | null,
  run: (position: Position) => T,
) =>
  moves
    ? moves.map((move) => engine.after(move, engine.start, run))
    : [run(engine.start)];

/** The user wins if the rival, which plays at random, makes a mistake. */
const isLucky = (
  engine: Engine,
  position: Position,
  random: Random,
): boolean => {
  if (engine.isWin(position)) return true;
  if (position.ply >= 9) return false;
  const moves = engine.movesAt(position);
  const move = engine.isUserTurn(position) ? moves[0] : pick(moves, random);
  return engine.after(move, position, (next) => isLucky(engine, next, random));
};

/** The time of a job of the race in milliseconds. */
const JOB_TIME = 120;
const MOST_IN_JOB = 400;

type Profile = Duel['profiles'][number];
const SEES_CARDS = 16;
/** The plays of the user that a simulated match examines in each turn. */
const MOVES_IN_DUEL = 4;
const seesCards = ({ isOpen }: Duel, [search]: Profile) =>
  isOpen || (search & SEES_CARDS) > 0;

/** The player always has the same answer to the same position. */
export const hasFixedAnswers = (duel: Duel) =>
  duel.profiles.length === 1 &&
  seesCards(duel, duel.profiles[0]) &&
  CARD_AI.strategy[duel.profiles[0][1]].randomness === 0;

/** The solver knows all the answers of the rival. */
export const isPredictable = ({ duel, unknown }: Match) =>
  duel !== undefined && unknown === 0 && hasFixedAnswers(duel);

/**
 * If the player does not see the cards of the user, the game gives it five random cards in their
 * place. Each one has at most the level of the real one.
 */
const guessOf = (hand: readonly number[], random: Random) =>
  hand.map((id) => {
    const levels = Math.floor(id / CARDS_IN_LEVEL) + 1;
    const level = Math.floor(random() * levels);
    return level * CARDS_IN_LEVEL + Math.floor(random() * CARDS_IN_LEVEL);
  });

/** Plays against a player of the game, which answers as the code of the game does. */
export const createDuel = (
  engine: Engine,
  duel: Duel,
  random: Random,
  isExhaustive: boolean,
) => {
  const profile = pick(duel.profiles, random);
  const [search, strategy] = profile;
  const depths = CARD_AI.search[search & 7];
  const weights = CARD_AI.strategy[strategy];
  const isSeen = seesCards(duel, profile);

  const answer = (position: Position) =>
    engine.answer(position, {
      depth: depths[CELL_COUNT - position.ply - 1],
      weights,
      guess: isSeen ? undefined : guessOf(duel.ownHand, random),
      random,
    });
  /** The share of the matches that the user wins from a turn of the rival. */
  const afterAnswer = (
    position: Position,
    times: number,
    isDeep: boolean,
  ): number => {
    if (position.ply === CELL_COUNT) return engine.isWonBy(position) ? 1 : 0;
    let total = 0;
    for (let time = 0; time < times; time++)
      total += engine.after(answer(position), position, (next) =>
        shareAt(next, times, isDeep),
      );
    return total / times;
  };
  /** The same from a turn of the user, who then makes the best play. */
  const shareAt = (
    position: Position,
    times: number,
    isDeep: boolean,
  ): number => {
    if (engine.isWin(position)) return 1;
    if (!isDeep || position.ply >= CELL_COUNT - 1) return 0;
    let moves = engine.movesAt(position);
    if (!isExhaustive && moves.length > MOVES_IN_DUEL)
      moves = moves
        .map((move) => ({
          move,
          share: engine.after(move, position, (next) =>
            afterAnswer(next, 1, false),
          ),
        }))
        .toSorted((a, b) => b.share - a.share)
        .slice(0, MOVES_IN_DUEL)
        .map(({ move }) => move);
    let best = 0;
    for (const move of moves) {
      const share = engine.after(move, position, (next) =>
        afterAnswer(next, times, isDeep),
      );
      best = Math.max(best, share);
      if (best === 1) break;
    }
    return best;
  };
  return { answer, afterAnswer, shareAt };
};

const HANDS_IN_DUEL_PLAN = 6;
const ANSWERS_IN_DUEL_PLAN = 2;
const HANDS_IN_PLAN = 12;
const ANSWERS_IN_PLAN = 10;
const LINES_IN_PLAN = 72;
const LINES_IN_DUEL_PLAN = 12;

export interface Line {
  engine: Engine;
  duel?: ReturnType<typeof createDuel>;
  path: Move[];
}
export const atEnd = <T>(
  { engine, path }: Line,
  run: (position: Position) => T,
): T => {
  const walk = (index: number, position: Position): T =>
    index === path.length
      ? run(position)
      : engine.after(path[index], position, (next) => walk(index + 1, next));
  return walk(0, engine.start);
};

/**
 * The next plays that work after the largest number of answers of the rival. The user must not
 * learn a different sequence for each answer.
 */
const planFrom = (
  match: Match,
  first: Move,
  random: Random,
  isLuckNecessary: boolean,
): PlanStep[] => {
  const hands = match.duel ? HANDS_IN_DUEL_PLAN : HANDS_IN_PLAN;
  const count = match.unknown || match.duel ? hands : 1;
  let lines: Line[] = Array.from({ length: count }, () => {
    const engine = engineOf(match, dealRival(match, random));
    const duel = match.duel && createDuel(engine, match.duel, random, false);
    return { engine, duel, path: [first] };
  });
  const isOpenLine = ({ duel, engine }: Line, position: Position) =>
    duel ? duel.shareAt(position, 1, true) > 0 : engine.isWin(position);
  const isGoodPlay = ({ duel, engine }: Line, position: Position) =>
    duel ? duel.afterAnswer(position, 1, true) > 0 : engine.isWin(position);
  if (!isLuckNecessary && !match.duel) {
    const won = lines.filter((line) => atEnd(line, line.engine.isWin));
    if (won.length) lines = won;
  }
  const steps: PlanStep[] = [{ ...first, share: 1 }];
  const left = Math.ceil((9 - match.board.length) / 2);
  while (steps.length < left && lines.length) {
    const answered = lines.flatMap((line) =>
      atEnd(line, (position) => {
        const { duel } = line;
        if (duel)
          return Array.from(
            { length: ANSWERS_IN_DUEL_PLAN },
            (): Line => ({
              ...line,
              path: [...line.path, duel.answer(position)],
            }),
          );
        const moves = line.engine.movesAt(position);
        const answers = Math.min(
          moves.length,
          Math.max(ANSWERS_IN_PLAN, Math.ceil(LINES_IN_PLAN / lines.length)),
        );
        for (let index = 0; index < answers; index++) {
          const other = index + Math.floor(random() * (moves.length - index));
          [moves[index], moves[other]] = [moves[other], moves[index]];
        }
        return moves
          .slice(0, answers)
          .map((move): Line => ({ ...line, path: [...line.path, move] }));
      }),
    );
    const winning = answered.filter((line) =>
      atEnd(line, (position) => isOpenLine(line, position)),
    );
    const open = winning.length ? winning : answered;
    const most = match.duel ? LINES_IN_DUEL_PLAN : LINES_IN_PLAN;
    while (open.length > most)
      open.splice(Math.floor(random() * open.length), 1);
    const found = new Map<string, { move: Move; lines: Line[] }>();
    const find = (isAny: boolean) => {
      for (const line of open)
        atEnd(line, (position) => {
          for (const move of line.engine.movesAt(position)) {
            const isGood =
              isAny ||
              line.engine.after(move, position, (next) =>
                isGoodPlay(line, next),
              );
            if (!isGood) continue;
            const key = `${move.card} ${move.cell}`;
            const entry = found.get(key) ?? { move, lines: [] };
            entry.lines.push({ ...line, path: [...line.path, move] });
            found.set(key, entry);
          }
        });
    };
    find(!winning.length);
    // A player with random preferences can answer differently the second time.
    if (!found.size) find(true);
    const best = [...found.values()].reduce((a, b) =>
      b.lines.length > a.lines.length ? b : a,
    );
    steps.push({ ...best.move, share: best.lines.length / open.length });
    lines = best.lines;
  }
  return steps;
};

/** All the plays until the end of a match that the user wins against a player with fixed answers. */
const sequenceFrom = (match: Match, first: Move | null): NextPlay[] => {
  const engine = engineOf(match);
  const duel = createDuel(engine, match.duel as Duel, randomFrom(1), true);
  const winningPlay = (position: Position) =>
    engine
      .movesAt(position)
      .find((move) =>
        engine.after(
          move,
          position,
          (next) => duel.afterAnswer(next, 1, true) === 1,
        ),
      );
  const walk = (position: Position, known: Move | null): NextPlay[] => {
    if (position.ply === CELL_COUNT) return [];
    const isUser = engine.isUserTurn(position);
    const move = isUser
      ? (known ?? winningPlay(position))
      : duel.answer(position);
    if (!move) return [];
    return engine.after(move, position, (next) => [
      { ...move, isUser },
      ...walk(next, null),
    ]);
  };
  return walk(engine.start, first);
};

/** With this number of equal answers, another one has a probability of less than 0.3 % (confidence of 95 %). */
const EQUAL_ANSWERS = 1000;

/** The play of the rival after these plays. Null: it can make different ones. */
const onlyAnswer = (match: Match, path: Move[]): Move | null => {
  const { duel, rivalHand, unknown } = match;
  if (!duel && unknown) return null;
  const random = randomFrom(1);
  const known = unknown ? undefined : engineOf(match, rivalHand);
  const times = !duel || isPredictable(match) ? 1 : EQUAL_ANSWERS;
  let only: Move | null = null;
  for (let time = 0; time < times; time++) {
    const engine = known ?? engineOf(match, dealRival(match, random));
    const moves = atEnd({ engine, path }, (position) =>
      duel
        ? [createDuel(engine, duel, random, false).answer(position)]
        : engine.movesAt(position),
    );
    for (const move of moves) {
      if (move.card >= rivalHand.length) return null;
      only ??= move;
      if (
        move.cell !== only.cell ||
        rivalHand[move.card] !== rivalHand[only.card]
      )
        return null;
    }
  }
  return only;
};

/** The answers of the rival to the next plays of the user, until it can make different ones. */
const answersTo = (match: Match, steps: Move[]): Move[] => {
  const answers: Move[] = [];
  const path: Move[] = [];
  for (const step of steps.length ? steps : [null]) {
    if (step) {
      if (path.some(({ cell }) => cell === step.cell)) break;
      path.push(step);
    }
    if (match.board.length + path.length === CELL_COUNT) break;
    const answer = onlyAnswer(match, path);
    if (!answer) break;
    answers.push(answer);
    path.push(answer);
  }
  return answers;
};

const isWinnable = (match: Match, move: Move | null, hand: number[]) => {
  const engine = engineOf(match, hand);
  return afterMoves(engine, move && [move], engine.isWin)[0];
};

/** The numbers of the match against the hand with this index. */
export const randomOfGame = (index: number) => randomFrom(index * 7919 + 1);

const RUN: {
  [Kind in Job['kind']]: (
    job: Extract<Job, { kind: Kind }>,
  ) => JobResults[Kind];
} = {
  hand: ({ match, moves, seed }) => {
    const engine = engineOf(match, dealRival(match, randomFrom(seed)));
    return afterMoves(engine, moves, engine.isWin);
  },
  duel: ({ isDeep, match, moves, seed, times }) => {
    const random = randomFrom(seed);
    const engine = engineOf(match, dealRival(match, random));
    const duel = createDuel(
      engine,
      match.duel as Duel,
      random,
      isPredictable(match),
    );
    return afterMoves(engine, moves, (position) =>
      duel.afterAnswer(position, times, isDeep),
    );
  },
  race: ({ count, from, group, match, move }) => {
    const start = performance.now();
    const tally: Tally = { ...EMPTY_TALLY };
    const handAt = createHands(match)[group].at;
    const games = match.duel && gamesOf(match, match.duel);
    games?.setFirst(move);
    for (let index = from; index < from + count; index++) {
      const random = randomOfGame(index);
      const { hand, weight } = handAt(index, random);
      const isWon = games
        ? games.play(hand, seedFrom(random))
        : isWinnable(match, move, hand);
      tally.games++;
      tally.weight += weight;
      tally.squares += weight ** 2;
      if (isWon) tally.wins += weight;
    }
    const speed = tally.games / (performance.now() - start);
    tally.wanted = Math.min(MOST_IN_JOB, Math.round(JOB_TIME * speed));
    return tally;
  },
  proof: ({ limit, match, move }) => {
    const engine = engineOf(match);
    engine.setLimit(limit);
    try {
      return afterMoves(engine, move && [move], engine.isWin)[0];
    } catch (error) {
      if (error instanceof SearchLimit) return null;
      throw error;
    }
  },
  luck: ({ match, moves, seed, times }) => {
    const random = randomFrom(seed);
    const engine = engineOf(match, dealRival(match, random));
    return afterMoves(engine, moves, (position) => {
      let wins = 0;
      for (let time = 0; time < times; time++)
        if (isLucky(engine, position, random)) wins++;
      return wins / times;
    });
  },
  plan: ({ isLucky, match, move, seed }) =>
    planFrom(match, move, randomFrom(seed), isLucky),
  sequence: ({ match, move }) => sequenceFrom(match, move),
  answers: ({ match, steps }) => answersTo(match, steps),
  possible: ({ limit, match }) => {
    const engine = engineOf(match);
    engine.setLimit(limit);
    try {
      return engine.couldWin(engine.start);
    } catch (error) {
      if (error instanceof SearchLimit) return true;
      throw error;
    }
  },
};
export const runJob = <J extends Job>(job: J) =>
  (RUN[job.kind] as (job: Job) => JobResults[J['kind']])(job);
export type JobRunner = <J extends Job>(
  job: J,
) => Promise<JobResults[J['kind']]>;

export interface Way {
  /** With a confidence of 95 %, the real share is not farther than this from `share`. */
  margin?: number;
  move: Move;
  /** The share of the matches that the user wins. */
  share: number;
  steps: PlanStep[];
}
export interface Solution {
  /**
   * - `sure`: the user wins against all the hands and all the answers.
   * - `chance`: the user wins against a part of the hands, also if the rival makes no mistakes.
   * - `mistake`: the user wins only if the rival makes a mistake.
   * - `lost`: the selected player wins against all the sequences of plays.
   * - `impossible`: no sequence of plays gives the victory.
   */
  kind: 'sure' | 'chance' | 'mistake' | 'lost' | 'impossible';
  /** The best ways first. It is empty if the rival plays now. */
  ways: Way[];
  /** The share of the best way, or of the match if the rival plays now. */
  share: number;
  /** How many hands of the rival the solver tried with the best play. */
  hands: number;
  margin?: number;
  isFinal: boolean;
  /** The rival is a player of the game, and it answers as in the game. */
  isDuel?: boolean;
  /** All the next plays of the two sides, if the rival always answers in the same way. */
  sequence?: NextPlay[];
  /** The first plays that the solver found. Their shares are too high, because the user sees the hidden cards. */
  isRough?: boolean;
  /** The solver looks for a play that always wins. */
  isChecking?: boolean;
}

const ROUNDS = [
  { hands: 6, kept: 20 },
  { hands: 12, kept: 12 },
  { hands: 24, kept: 6 },
];
/** After this number of lost hands, the solver looks for the mistakes of the rival. */
const HANDS_WITHOUT_VICTORY = 40;
const DUEL_ROUNDS = [
  { hands: 6, kept: 14, isDeep: false },
  { hands: 12, kept: 3, isDeep: true },
];
const WAYS = 3;
/** The jobs of the race at the same time. */
const LANES = 24;
/** The graphics card is quick only with many matches together. */
const LARGE_LANES = 48;
const LARGE_JOB = 512;
const MOST_IN_LARGE_JOB = 4096;
const SHOW_TIME = 400;
const FIRST_GAMES = 12;
const FAVORITE_GAMES = 48;
/** The standard deviations of the 95 % margin, and the ones to stop a play. */
const CONFIDENCE = 1.96;
const CLEAR_DIFFERENCE = 3.5;
const LEAST_MARGIN = 0.005;

const estimate = (
  groups: (Tally & HandGroup)[],
  isExact: boolean,
): { share: number; variance: number; margin: number } => {
  let share = 0;
  let variance = 0;
  for (const group of groups) {
    const { games, probability, size, squares, weight, wins } = group;
    const own = weight ? wins / weight : 0.5;
    const count = squares ? weight ** 2 / squares : 0;
    // The four more matches keep a margin when all the results are the same.
    const safe = (own * count + 2) / (count + 4);
    const left = isExact ? Math.max(0, 1 - games / size) : 1;
    share += probability * own;
    variance += (probability ** 2 * safe * (1 - safe) * left) / (count + 4);
  }
  return { share, variance, margin: CONFIDENCE * Math.sqrt(variance) };
};
const LUCK_HANDS = 12;
const LUCK_TIMES = 12;
/** The proofs are slow, so they leave the other workers to the race. */
const PROOF_LANES = 2;
const PROOF_LIMITS = [300_000, 6_000_000];
const POSSIBLE_LIMIT = 3_000_000;

export interface Progress {
  /** The matches of the plays that left the race count as done. */
  done: number;
  played: number;
  /** The matches of all the first plays against all the hands. */
  total: number;
}
interface Options {
  onProgress?: (progress: Progress) => void;
  /** The most matches of the race. Without it, the race ends after all the hands. */
  most?: number;
  /** A graphics card plays a part of the matches. */
  hasLargeJobs?: () => boolean;
}

/** Finds the best plays. It gives each better solution to `onSolution`, because the last one can be slow. */
export const solveMatch = async (
  match: Match,
  run: JobRunner,
  onSolution: (solution: Solution) => void,
  { hasLargeJobs, most = Number.POSITIVE_INFINITY, onProgress }: Options = {},
) => {
  const engine = engineOf(match, dealRival(match, randomFrom(1)));
  const isUserTurn = engine.isUserTurn(engine.start);
  const moves = isUserTurn ? engine.movesAt(engine.start) : null;
  const isKnown = match.unknown === 0;
  const entries = (moves ?? [null]).map((move) => ({
    move,
    wins: 0,
    hands: 0,
    luck: 0,
  }));
  type Entry = (typeof entries)[number];
  const shareOf = ({ wins, hands }: Entry) => (hands ? wins / hands : 0);
  const movesOf = (list: Entry[]) =>
    isUserTurn ? list.map(({ move }) => move as Move) : null;
  /** The best plays, before their next plays are ready. */
  const firstPlays = (list: Entry[]): Way[] =>
    list.slice(0, WAYS).flatMap((entry) => {
      const { move } = entry;
      const share = shareOf(entry);
      return move && share
        ? [{ move, share, steps: [{ ...move, share: 1 }] }]
        : [];
    });
  let seed = 1;
  let hands = 0;
  const plan = async (list: Entry[], shareIn: (entry: Entry) => number) => {
    const ways = list.filter((entry) => entry.move && shareIn(entry) > 0);
    return Promise.all(
      ways.map(async (entry): Promise<Way> => {
        const move = entry.move as Move;
        const steps = await run({
          kind: 'plan',
          match,
          move,
          seed: 1,
          isLucky: entry.wins === 0,
        });
        return { move, share: shareIn(entry), steps };
      }),
    );
  };
  const sure = async (entry: Entry): Promise<Solution> => {
    const result = { kind: 'sure', share: 1, hands, isFinal: true } as const;
    if (!isPredictable(match))
      return { ...result, ways: await plan([entry], () => 1) };
    const { move } = entry;
    const sequence = await run({ kind: 'sequence', match, move });
    const steps = sequence
      .filter(({ isUser }) => isUser)
      .map(({ card, cell }) => ({ card, cell, share: 1 }));
    return {
      ...result,
      ways: move ? [{ move, share: 1, steps }] : [],
      sequence,
    };
  };

  /** Only a play that never lost can win against all the hands. */
  const prove = async () => {
    let open = entries
      .filter((entry) => entry.hands && entry.wins === entry.hands)
      .toSorted((a, b) => b.hands - a.hands);
    for (const limit of PROOF_LIMITS) {
      const waiting = [...open];
      const unproved: Entry[] = [];
      let winner: Entry | null = null;
      const lane = async () => {
        for (;;) {
          const entry = winner ? undefined : waiting.shift();
          if (!entry) return;
          const { move } = entry;
          const isProved = await run({ kind: 'proof', match, move, limit });
          if (isProved) winner ??= entry;
          if (isProved === null) unproved.push(entry);
        }
      };
      await Promise.all(Array.from({ length: PROOF_LANES }, lane));
      if (winner) return winner;
      open = unproved;
    }
    return null;
  };

  const showRough = (list: Entry[]) =>
    onSolution({
      kind: 'chance',
      ways: firstPlays(list),
      share: shareOf(list[0]),
      hands,
      isFinal: false,
      isDuel: match.duel !== undefined,
      isRough: true,
    });

  /**
   * Plays matches against all the possible hands. A play leaves the race when it is clearly worse
   * than the best one. At the same time, looks for a play that always wins.
   */
  const race = async (favorites: Entry[]) => {
    const groups = createHands(match);
    const isDuel = match.duel !== undefined;
    const runners = [
      ...favorites,
      ...entries.filter((entry) => !favorites.includes(entry)),
    ].map((entry, place) => ({
      entry,
      isFavorite: place < favorites.length,
      isOut: false,
      steps: undefined as PlanStep[] | undefined,
      isPlanned: false,
      groups: groups.map(() => ({ ...EMPTY_TALLY, sent: 0 })),
    }));
    type Runner = (typeof runners)[number];
    const count = (runner: Runner, key: 'sent' | 'games') =>
      runner.groups.reduce((sum, group) => sum + group[key], 0);
    const resultOf = (runner: Runner) =>
      estimate(
        runner.groups.map((tally, index) => ({ ...groups[index], ...tally })),
        !isDuel,
      );
    const population = groups.reduce((sum, { size }) => sum + size, 0);
    /** A match against a player of the game has luck, so few hands need more than one match each. */
    const targetOf = (runner: Runner) => {
      if (!isDuel) return population;
      const { variance } = resultOf(runner);
      const games = count(runner, 'games');
      const enough = (games * variance) / (LEAST_MARGIN / CONFIDENCE) ** 2;
      return Math.max(population, Math.ceil(enough));
    };
    const isDone = (runner: Runner) =>
      runner.isOut || count(runner, 'sent') >= targetOf(runner);
    const boundsOf = (runner: Runner) => {
      const { share, variance } = resultOf(runner);
      const margin = CLEAR_DIFFERENCE * Math.sqrt(variance);
      return { low: share - margin, high: share + margin };
    };
    const ranking = (least: number) =>
      runners
        .filter((runner) => count(runner, 'games') >= least)
        .map((runner) => ({ runner, ...resultOf(runner) }))
        .toSorted((a, b) => b.share - b.margin - (a.share - a.margin));

    let games = 0;
    let sent = 0;
    let wanted = 1;
    let isChecking = true;
    let winner: Entry | null = null;
    let shownAt = Number.NEGATIVE_INFINITY;

    const show = (isFinal: boolean) => {
      const tried = ranking(FAVORITE_GAMES);
      const best = (
        tried.length >= favorites.length ? tried : ranking(FIRST_GAMES)
      ).slice(0, WAYS);
      if (!best.length) return;
      shownAt = performance.now();
      for (const { runner } of best) {
        const { move, wins } = runner.entry;
        if (!move || runner.isPlanned) continue;
        runner.isPlanned = true;
        run({ kind: 'plan', match, move, seed: 1, isLucky: wins === 0 }).then(
          (steps) => {
            runner.steps = steps;
          },
          () => {},
        );
      }
      onSolution({
        kind: 'chance',
        ways: best.flatMap(({ margin, runner, share }) => {
          const { move } = runner.entry;
          const steps = runner.steps ?? (move && [{ ...move, share: 1 }]);
          return move && steps ? [{ move, share, margin, steps }] : [];
        }),
        share: best[0].share,
        margin: best[0].margin,
        hands: count(best[0].runner, 'games'),
        isFinal,
        isDuel,
        isChecking,
      });
    };

    const nextRunner = () => {
      if (sent >= most) return undefined;
      const open = runners.filter((runner) => !isDone(runner));
      const isNew = (runner: Runner) =>
        runner.isFavorite && count(runner, 'sent') < FAVORITE_GAMES;
      const isUnknown = (runner: Runner) => count(runner, 'sent') < FIRST_GAMES;
      const first = open.filter(open.some(isNew) ? isNew : isUnknown);
      if (first.length)
        return first.toSorted((a, b) => count(a, 'sent') - count(b, 'sent'))[0];
      // The play with the highest possible share is the one that can change the result.
      const hopeOf = (runner: Runner) => {
        const { share, variance } = resultOf(runner);
        const left = count(runner, 'games') / count(runner, 'sent');
        return share + CLEAR_DIFFERENCE * Math.sqrt(variance * left);
      };
      return open
        .map((runner) => ({ runner, hope: hopeOf(runner) }))
        .toSorted((a, b) => b.hope - a.hope)[0]?.runner;
    };
    /** The group of hands with the fewest matches, in proportion to its probability. */
    const nextGroup = (runner: Runner) => {
      const list = groups.map((group, index) => ({
        ...group,
        index,
        tally: runner.groups[index],
      }));
      const open = list.filter(({ size, tally }) => tally.sent < size);
      return (open.length ? open : list).toSorted(
        (a, b) => a.tally.sent / a.probability - b.tally.sent / b.probability,
      )[0];
    };
    const drop = () => {
      const tried = runners.filter(
        (runner) => !runner.isOut && count(runner, 'games') >= FIRST_GAMES,
      );
      const bounds = tried.map(boundsOf);
      const best = Math.max(...bounds.map(({ low }) => low));
      // The play with the best lower limit always stays.
      for (const [index, runner] of tried.entries())
        if (
          bounds[index].low < best &&
          bounds[index].high < best + LEAST_MARGIN
        )
          runner.isOut = true;
    };

    const lane = async (isLarge: boolean) => {
      for (;;) {
        const runner = winner ? undefined : nextRunner();
        if (!runner) return;
        const { index, size, tally } = nextGroup(runner);
        const inGroup = size - (tally.sent % size);
        // Small jobs at first, so that all the plays get some matches quickly.
        const limit = isLarge
          ? Math.min(
              MOST_IN_LARGE_JOB,
              Math.max(LARGE_JOB, count(runner, 'sent')),
            )
          : Math.min(wanted, Math.max(4, count(runner, 'sent')));
        const jobSize = Math.max(1, Math.min(inGroup, most - sent, limit));
        const from = tally.sent;
        tally.sent += jobSize;
        sent += jobSize;
        const { move } = runner.entry;
        const result = await run({
          kind: 'race',
          match,
          move,
          group: index,
          from,
          count: jobSize,
          isLarge,
        });
        if (winner) return;
        for (const key of ['games', 'wins', 'weight', 'squares'] as const)
          tally[key] += result[key];
        games += result.games;
        if (!isLarge) wanted = result.wanted;
        if (performance.now() - shownAt < SHOW_TIME) continue;
        drop();
        show(false);
        onProgress?.({
          played: games,
          done: runners.reduce(
            (sum, other) =>
              sum + (other.isOut ? targetOf(other) : count(other, 'games')),
            0,
          ),
          total: runners.reduce((sum, other) => sum + targetOf(other), 0),
        });
      }
    };
    const check = async () => {
      winner = isKnown ? null : await prove();
      isChecking = false;
      if (winner) onSolution(await sure(winner));
    };
    const largeLanes = isDuel && hasLargeJobs?.() ? LARGE_LANES : 0;
    await Promise.all([
      check(),
      ...Array.from({ length: LANES }, () => lane(false)),
      ...Array.from({ length: largeLanes }, () => lane(true)),
    ]);
    if (!winner) show(true);
  };

  /** Against a player of the game. Returns false if the user never wins. */
  const solveDuel = async () => {
    if (isPredictable(match)) {
      const shares = await Promise.all(
        entries.map(async (entry) => {
          const [share] = await run({
            kind: 'duel',
            match,
            seed: 1,
            moves: movesOf([entry]),
            times: 1,
            isDeep: true,
          });
          return share;
        }),
      );
      const winner = entries[shares.indexOf(1)];
      onSolution(
        winner
          ? { ...(await sure(winner)), isDuel: true }
          : {
              kind: 'lost',
              ways: [],
              share: 0,
              hands,
              isFinal: true,
              isDuel: true,
            },
      );
      return true;
    }
    let kept = entries;
    for (const { hands: count, isDeep, kept: most } of DUEL_ROUNDS) {
      const results = await Promise.all(
        Array.from({ length: count }, () =>
          run({
            kind: 'duel',
            match,
            seed: seed++,
            moves: movesOf(kept),
            times: 2,
            isDeep,
          }),
        ),
      );
      for (const entry of entries) {
        entry.hands = 0;
        entry.wins = 0;
      }
      for (const shares of results)
        for (const [place, entry] of kept.entries()) {
          entry.hands++;
          entry.wins += shares[place];
        }
      kept = kept.toSorted((a, b) => shareOf(b) - shareOf(a)).slice(0, most);
      if (shareOf(kept[0])) showRough(kept);
    }
    if (!shareOf(kept[0])) return false;
    await race(kept);
    return true;
  };

  if (isKnown) {
    // One job for each play: the first play that wins is enough.
    const winner = await new Promise<Entry | null>((resolve, reject) => {
      let left = entries.length;
      for (const entry of entries)
        run({ kind: 'hand', match, seed, moves: movesOf([entry]) }).then(
          ([isWin]) => {
            if (isWin) resolve(entry);
            else if (--left === 0) resolve(null);
          },
          reject,
        );
    });
    hands = 1;
    if (winner) return onSolution(await sure(winner));
  }
  if (match.duel) {
    if (await solveDuel()) return;
  } else if (!isKnown) {
    let kept = entries;
    for (const round of ROUNDS) {
      const results = await Promise.all(
        Array.from({ length: round.hands }, () =>
          run({ kind: 'hand', match, seed: seed++, moves: movesOf(kept) }),
        ),
      );
      hands += round.hands;
      for (const result of results)
        for (const [index, entry] of kept.entries()) {
          entry.hands++;
          if (result[index]) entry.wins++;
        }
      kept = kept
        .toSorted((a, b) => shareOf(b) - shareOf(a))
        .slice(0, round.kept);
      if (!shareOf(kept[0])) {
        if (hands < HANDS_WITHOUT_VICTORY) continue;
        break;
      }
      showRough(kept);
    }
    if (shareOf(kept[0])) return race(kept.slice(0, WAYS));
  }

  const count = isKnown ? 1 : LUCK_HANDS;
  const results = await Promise.all(
    Array.from({ length: count }, () =>
      run({
        kind: 'luck',
        match,
        seed: seed++,
        moves: movesOf(entries),
        times: isKnown ? LUCK_TIMES * 2 : LUCK_TIMES,
      }),
    ),
  );
  for (const [index, entry] of entries.entries())
    entry.luck =
      results.reduce((sum, shares) => sum + shares[index], 0) / count;
  const best = entries.toSorted((a, b) => b.luck - a.luck).slice(0, WAYS);
  const isPossible =
    best[0].luck > 0 ||
    (await run({ kind: 'possible', match, limit: POSSIBLE_LIMIT }));
  onSolution({
    kind: isPossible ? 'mistake' : 'impossible',
    ways: await plan(best, ({ luck }) => luck),
    share: best[0].luck,
    hands,
    isFinal: true,
  });
};
