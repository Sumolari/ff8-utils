import {
  atEnd,
  createDuel,
  type Duel,
  dealRival,
  engineOf,
  type Match,
  pick,
  type Random,
  randomFrom,
} from '@/logic/solver';
import type { Move, Position } from '@/logic/solver-engine';

// The reference of assembly/duel.ts: the same match, with the engine that has the proofs against
// the code of the game. It is slower, so only the tests use it.

const CELL_COUNT = 9;
/** Another possible hand: first the cards that the user saw, and then other cards. */
const dealAgain = (match: Match, seen: number[], random: Random) =>
  dealRival(
    {
      ...match,
      rivalHand: seen,
      unknown: match.rivalHand.length + match.unknown - seen.length,
      unique:
        match.unique && seen.includes(match.unique.id)
          ? undefined
          : match.unique,
    },
    random,
  );

/** Each hand and each play has its own random numbers, so their order is not important. */
const randomOf = (path: number[], hand: number, move = 0) => {
  let seed = 7;
  for (const code of path) seed = (Math.imul(seed, 31) + code) >>> 0;
  seed += Math.imul(hand, 0x9e3779b1) + Math.imul(move, 0x85ebca77);
  seed = Math.imul(seed ^ (seed >>> 16), 0x85ebca6b);
  seed = Math.imul(seed ^ (seed >>> 13), 0xc2b2ae35);
  return randomFrom((seed ^ (seed >>> 16)) >>> 0);
};

/** The other hands that the user examines in each turn, and how much worse a play must be to stop it. */
const MOST_HANDS = 32;
const LEAST_HANDS = 3;
const CLEAR_LOSS = 0.8;

/**
 * Plays a complete match. In each turn the user examines other possible hands, because the real
 * one is hidden. A user who sees it wins many more matches.
 */
export const playGame = (
  match: Match,
  choices: Map<string, Move>,
  first: Move | null,
  hidden: number[],
  random: Random,
) => {
  const duel = match.duel as Duel;
  const engine = engineOf(match, hidden);
  const rival = createDuel(engine, duel, random, false);
  const path: Move[] = [];
  const isRivalPlay = (index: number) =>
    index % 2 === (engine.isUserTurn(engine.start) ? 1 : 0);
  const codeOf = ({ card, cell }: Move) => card * CELL_COUNT + cell;

  /** Examines the plays against the same hands, and stops the ones that are clearly worse. */
  const search = (position: Position, codes: number[]) => {
    const played = path
      .filter((_, index) => isRivalPlay(index))
      .map(({ card }) => hidden[card]);
    const seen = [...new Set([...match.rivalHand, ...played])];
    const seenPath = path.map(({ card, cell }, index) => ({
      card: isRivalPlay(index) ? seen.indexOf(hidden[card]) : card,
      cell,
    }));
    let open = engine.movesAt(position).map((move) => ({ move, wins: 0 }));
    for (let hand = 1; hand <= MOST_HANDS && open.length > 1; hand++) {
      const handRandom = randomOf(codes, hand);
      const guess = engineOf(match, dealAgain(match, seen, handRandom));
      const profiles = [pick(duel.profiles, handRandom)];
      atEnd({ engine: guess, path: seenPath }, (start) => {
        for (const entry of open) {
          const random = randomOf(codes, hand, codeOf(entry.move) + 1);
          const other = createDuel(guess, { ...duel, profiles }, random, false);
          entry.wins += guess.after(entry.move, start, (next) =>
            other.afterAnswer(next, 1, false),
          );
        }
      });
      if (hand < LEAST_HANDS) continue;
      const most = Math.max(...open.map(({ wins }) => wins));
      const least = most - CLEAR_LOSS * Math.sqrt(hand);
      open = open.filter(({ wins }) => wins >= least);
    }
    return open.reduce((a, b) => (b.wins > a.wins ? b : a)).move;
  };
  /** The user knows the same in the same situation, so the play is always the same. */
  const choose = (position: Position) => {
    const codes = path.map((move, index) =>
      isRivalPlay(index)
        ? codeOf({ ...move, card: hidden[move.card] })
        : codeOf(move),
    );
    const key = codes.join();
    const known = choices.get(key);
    if (known) return known;
    const move = search(position, codes);
    choices.set(key, move);
    return move;
  };
  const play = (position: Position): boolean => {
    if (position.ply === CELL_COUNT) return engine.isWonBy(position);
    const isUser = engine.isUserTurn(position);
    let move: Move;
    if (!isUser) move = rival.answer(position);
    else move = path.length || !first ? choose(position) : first;
    path.push(move);
    return engine.after(move, position, play);
  };
  return play(engine.start);
};
