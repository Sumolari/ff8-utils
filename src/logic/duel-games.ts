import { CARD_AI } from './card-players';
import { CARDS, isUnique, levelOfCard } from './cards';
import wasmUrl from './duel.wasm?inline';
import type { Duel, Match } from './solver';
import { type Move, VICTORY_SCORE } from './solver-engine';

/** The functions and the addresses of assembly/duel.ts. */
interface DuelExports extends Record<string, unknown> {
  memory: WebAssembly.Memory;
  setup: () => void;
  game: (seed: number) => number;
  addChoice: (low: number, high: number, move: number) => number;
}
type Area =
  | 'BOARD'
  | 'CHANGES'
  | 'CONFIG'
  | 'DEPTHS'
  | 'HAND'
  | 'HIDDEN'
  | 'LEVEL_CARDS'
  | 'LEVEL_SIZES'
  | 'NEW_CHOICES'
  | 'NEW_COUNT'
  | 'OWN_HAND'
  | 'PERCENT'
  | 'POWERS'
  | 'PROFILES'
  | 'VALUES'
  | 'WEIGHTS';

const CELL_COUNT = 9;
const HAND_SIZE = 5;
/** The sizes of the rows in the memory of assembly/duel.ts. */
const CARDS_IN_ROW = 128;
const LEVELS_IN_ROW = 16;
const WEIGHTS_IN_ROW = 8;
const NUMBERS_IN_CHOICE = 4;
const FIRST_PLAY = 13;
/** The game stores the preferences as integers with 12 bits for the fraction. */
const FRACTION_BITS = 12;
const POWER_SCALE = 200;

/** The bit of the card of the rival that the user wants, while it is not on the board. */
const NOT_PLAYED = 1 << CELL_COUNT;
/** The numbers of the goal, for WebAssembly and for the graphics card. */
export const goalNumbers = ({ goal }: Match) => {
  const { cells = [], rivalCard = -1 } = goal?.kept ?? {};
  const cellBits = cells.reduce((bits, cell) => bits | (1 << cell), 0);
  return {
    score: goal?.score ?? VICTORY_SCORE,
    hasKept: goal?.kept !== undefined,
    rivalCard,
    required: rivalCard < 0 ? cellBits : cellBits | NOT_PLAYED,
  };
};

const load = () => {
  const text = atob(wasmUrl.slice(wasmUrl.indexOf(',') + 1));
  const bytes = Uint8Array.from(text, (letter) => letter.charCodeAt(0));
  const { exports } = new WebAssembly.Instance(new WebAssembly.Module(bytes));
  const wasm = exports as unknown as DuelExports;
  const { buffer } = wasm.memory;
  const addressOf = (area: Area) => (wasm[area] as WebAssembly.Global).value;
  const bytesOf = (area: Area) => new Uint8Array(buffer, addressOf(area));
  const numbersOf = (area: Area) => new Int32Array(buffer, addressOf(area));

  const changesOf = () => new Int8Array(buffer, addressOf('CHANGES'));

  const writeTables = () => {
    for (const { id, power, values } of CARDS) {
      const [top, left, right, bottom] = values;
      numbersOf('VALUES')[id] =
        top | (bottom << 8) | (left << 16) | (right << 24);
      for (const [strategy, { cardPower }] of CARD_AI.strategy.entries())
        numbersOf('POWERS')[strategy * CARDS_IN_ROW + id] =
          Math.floor((power * (cardPower << FRACTION_BITS)) / POWER_SCALE) >>
          FRACTION_BITS;
    }
    for (const [strategy, weights] of CARD_AI.strategy.entries()) {
      const { cardPower, hand, ownTurn, randomness, tile } = weights;
      const numbers = [tile, ownTurn, hand, randomness].map((weight) =>
        Math.round(weight * 2 ** FRACTION_BITS),
      );
      numbers[3]++;
      numbersOf('WEIGHTS').set(
        [...numbers, cardPower > 0 ? 1 : 0],
        strategy * WEIGHTS_IN_ROW,
      );
    }
    for (const [search, depths] of CARD_AI.search.entries())
      bytesOf('DEPTHS').set(depths, search * CELL_COUNT);
  };
  writeTables();

  const setMatch = (match: Match, duel: Duel) => {
    const { board, elements, hand, levels, rivalHand, rules, unique } = match;
    const changes = changesOf();
    for (const card of CARDS)
      for (let cell = 0; cell < CELL_COUNT; cell++) {
        const element = rules.includes('elemental') && elements[cell];
        changes[card.id * CELL_COUNT + cell] = element
          ? card.element === element
            ? 1
            : -1
          : 0;
      }
    let filled = 0;
    let users = 0;
    for (const { cell, id, isUser } of board) {
      bytesOf('BOARD')[cell] = id;
      filled |= 1 << cell;
      if (isUser) users |= 1 << cell;
    }
    for (const [row, level] of levels.entries()) {
      const ids = CARDS.map(({ id }) => id).filter(
        (id) => levelOfCard(id) === level && !isUnique(id),
      );
      bytesOf('LEVEL_SIZES')[row] = ids.length;
      bytesOf('LEVEL_CARDS').set(ids, row * LEVELS_IN_ROW);
    }
    numbersOf('PROFILES').set(duel.profiles.flat());
    bytesOf('OWN_HAND').set(duel.ownHand);
    bytesOf('HAND').set(hand);
    new Float64Array(buffer, addressOf('PERCENT'))[0] = unique?.percent ?? 0;
    const { hasKept, required, rivalCard, score } = goalNumbers(match);
    numbersOf('CONFIG').set([
      Number(rules.includes('same')),
      Number(rules.includes('plus')),
      Number(rules.includes('sameWall')),
      Number(match.isUserFirst),
      board.length,
      filled,
      users,
      hand.length,
      rivalHand.length,
      rivalHand.length + match.unknown,
      unique?.id ?? -1,
      duel.profiles.length,
      levels.length,
      -1,
      0,
      Number(duel.isOpen),
      score,
      Number(hasKept),
      rivalCard,
      required,
    ]);
    wasm.setup();
  };
  /** Without a first play, the rival plays first. */
  const setFirst = (first: Move | null) =>
    numbersOf('CONFIG').set([first?.card ?? -1, first?.cell ?? 0], FIRST_PLAY);
  /** Plays a complete match against a hand. The seed is a number of 32 bits. */
  const play = (hand: readonly number[], seed: number) => {
    bytesOf('HIDDEN').set(hand.slice(0, HAND_SIZE));
    return Boolean(wasm.game(seed));
  };
  const takeNew = () => {
    const count = numbersOf('NEW_COUNT');
    const address = addressOf('NEW_CHOICES');
    const size = count[0] * NUMBERS_IN_CHOICE;
    count[0] = 0;
    return size ? new Int32Array(buffer, address, size).slice() : null;
  };
  const add = (choices: Int32Array) => {
    for (let at = 0; at < choices.length; at += NUMBERS_IN_CHOICE)
      wasm.addChoice(choices[at], choices[at + 1], choices[at + 2]);
  };
  const percentOf = () => new Float64Array(buffer, addressOf('PERCENT'))[0];
  return {
    setMatch,
    setFirst,
    play,
    takeNew,
    add,
    bytesOf,
    numbersOf,
    percentOf,
    changesOf,
  };
};

let games: ReturnType<typeof load> | undefined;
let current = '';

/**
 * Plays complete matches against a player of the game. The user knows only the cards on the board,
 * and examines other possible hands in each turn. The plays of the user stay for the last match.
 */
export const gamesOf = (match: Match, duel: Duel) => {
  games ??= load();
  const key = JSON.stringify(match);
  if (key !== current) games.setMatch(match, duel);
  current = key;
  return games;
};

export interface SharedChoices {
  match: string;
  choices: Int32Array;
}
/** The workers share the plays of the user, because each one is slow to calculate. */
export const takeNewChoices = (): SharedChoices | null => {
  const choices = games?.takeNew();
  return choices ? { match: current, choices } : null;
};
export const addChoices = ({ choices, match }: SharedChoices) => {
  if (match === current) games?.add(choices);
};
