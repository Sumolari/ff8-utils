import type { Element } from '@/models/element';
import { BOARD_RULES, type BoardRule } from './arena';
import { type CardPlayer, uniqueCardOf } from './card-players';
import { CARDS, cardOf, isUnique, levelOfCard, RANDOM_LEVELS } from './cards';
import {
  createEngine,
  type Engine,
  type EngineMatch,
  type Move,
  type Position,
  SearchLimit,
} from './solver-engine';

export const HAND_SIZE = 5;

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
  /** The levels and the unique card from which the rival takes the unknown cards. */
  levels: number[];
  unique?: { id: number; percent: number };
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
type Random = () => number;
const pick = <T>(list: readonly T[], random: Random) =>
  list[Math.floor(random() * list.length)];

/** The game takes a random level and then a random card of that level, without repeated cards. */
const dealRival = (match: Match, random: Random) => {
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

const engineOf = (match: Match, rivalHand?: number[]): Engine => {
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
  };
  return createEngine(input);
};

export type Job = { match: Match } & (
  | { kind: 'hand'; seed: number; moves: Move[] | null }
  | { kind: 'proof'; move: Move | null; limit: number }
  | { kind: 'luck'; seed: number; moves: Move[] | null; times: number }
  | { kind: 'plan'; seed: number; move: Move; isLucky: boolean }
  | { kind: 'possible'; limit: number }
);
/** One step of a plan: the play, and the share of the answers of the rival after which it works. */
export interface PlanStep extends Move {
  share: number;
}
export interface JobResults {
  /** For each play, does it win against one possible hand? */
  hand: boolean[];
  /** Null: the search did not end. */
  proof: boolean | null;
  luck: number[];
  plan: PlanStep[];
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

const HANDS_IN_PLAN = 12;
const ANSWERS_IN_PLAN = 10;
const LINES_IN_PLAN = 72;

interface Line {
  engine: Engine;
  path: Move[];
}
const atEnd = <T>(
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
  const count = match.unknown ? HANDS_IN_PLAN : 1;
  let lines: Line[] = Array.from({ length: count }, () => ({
    engine: engineOf(match, dealRival(match, random)),
    path: [first],
  }));
  if (!isLuckNecessary) {
    const won = lines.filter((line) => atEnd(line, line.engine.isWin));
    if (won.length) lines = won;
  }
  const steps: PlanStep[] = [{ ...first, share: 1 }];
  const left = Math.ceil((9 - match.board.length) / 2);
  while (steps.length < left && lines.length) {
    const answered = lines.flatMap((line) =>
      atEnd(line, (position) => {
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
    const winning = answered.filter((line) => atEnd(line, line.engine.isWin));
    const open = winning.length ? winning : answered;
    while (open.length > LINES_IN_PLAN)
      open.splice(Math.floor(random() * open.length), 1);
    const found = new Map<string, { move: Move; lines: Line[] }>();
    for (const line of open)
      atEnd(line, (position) => {
        for (const move of line.engine.movesAt(position)) {
          const isGood =
            !winning.length ||
            line.engine.after(move, position, line.engine.isWin);
          if (!isGood) continue;
          const key = `${move.card} ${move.cell}`;
          const entry = found.get(key) ?? { move, lines: [] };
          entry.lines.push({ ...line, path: [...line.path, move] });
          found.set(key, entry);
        }
      });
    const best = [...found.values()].reduce((a, b) =>
      b.lines.length > a.lines.length ? b : a,
    );
    steps.push({ ...best.move, share: best.lines.length / open.length });
    lines = best.lines;
  }
  return steps;
};

const RUN: {
  [Kind in Job['kind']]: (
    job: Extract<Job, { kind: Kind }>,
  ) => JobResults[Kind];
} = {
  hand: ({ match, moves, seed }) => {
    const engine = engineOf(match, dealRival(match, randomFrom(seed)));
    return afterMoves(engine, moves, engine.isWin);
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
   * - `impossible`: no sequence of plays gives the victory.
   */
  kind: 'sure' | 'chance' | 'mistake' | 'impossible';
  /** The best ways first. It is empty if the rival plays now. */
  ways: Way[];
  /** The share of the best way, or of the match if the rival plays now. */
  share: number;
  /** How many possible hands of the rival the solver tried. */
  hands: number;
  isFinal: boolean;
}

const ROUNDS = [
  { hands: 6, kept: 20 },
  { hands: 12, kept: 12 },
  { hands: 24, kept: 6 },
  { hands: 60, kept: 3 },
];
/** After this number of lost hands, the solver looks for the mistakes of the rival. */
const HANDS_WITHOUT_VICTORY = 40;
const WAYS = 3;
const LUCK_HANDS = 12;
const LUCK_TIMES = 12;
const PROOF_LIMITS = [300_000, 6_000_000];
const POSSIBLE_LIMIT = 3_000_000;

/** Finds the best plays. It gives each better solution to `onSolution`, because the last one can be slow. */
export const solveMatch = async (
  match: Match,
  run: JobRunner,
  onSolution: (solution: Solution) => void,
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
  const sure = async (entry: Entry): Promise<Solution> => ({
    kind: 'sure',
    ways: await plan([entry], () => 1),
    share: 1,
    hands,
    isFinal: true,
  });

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
  } else {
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
      onSolution({
        kind: 'chance',
        ways: kept.slice(0, WAYS).flatMap(({ move, ...entry }) => {
          const share = entry.wins / entry.hands;
          return move && share
            ? { move, share, steps: [{ ...move, share: 1 }] }
            : [];
        }),
        share: shareOf(kept[0]),
        hands,
        isFinal: false,
      });
    }
    if (shareOf(kept[0])) {
      const chance: Solution = {
        kind: 'chance',
        ways: await plan(kept.slice(0, WAYS), shareOf),
        share: shareOf(kept[0]),
        hands,
        isFinal: false,
      };
      onSolution(chance);
      // Only a play that never lost can win against all the hands.
      let open = entries
        .filter((entry) => entry.wins === entry.hands)
        .toSorted((a, b) => b.hands - a.hands);
      for (const limit of PROOF_LIMITS) {
        const results = await Promise.all(
          open.map((entry) =>
            run({ kind: 'proof', match, move: entry.move, limit }),
          ),
        );
        const winner = open[results.indexOf(true)];
        if (winner) return onSolution(await sure(winner));
        open = open.filter((_, index) => results[index] === null);
      }
      return onSolution({ ...chance, isFinal: true });
    }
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
