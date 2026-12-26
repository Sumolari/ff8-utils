import {
  type Board,
  type BoardRule,
  EMPTY_BOARD,
  type Owner,
  type PlacedCard,
} from './arena';

export interface RuleExample {
  start: Board;
  rules: readonly BoardRule[];
  /** The card of the user, and the cell for it. */
  card: number;
  goal: number;
}

const boardOf = (cards: Record<number, [id: number, owner: Owner]>): Board =>
  EMPTY_BOARD.map((_, cell) => {
    if (!cards[cell]) return {};
    const [id, owner] = cards[cell];
    const card: PlacedCard = { id, owner };
    return { card };
  });

const RED_BAT = 3;
const BLOBRA = 4;
const GAYLA = 5;
const GESPER = 6;
const BLOOD_SOUL = 8;
const CATERCHIPILLAR = 9;
const COCKATRICE = 10;
const GRAT = 11;
const BUEL = 12;
const GLACIAL_EYE = 14;
const THRUSTAEVIS = 16;
const CREEPS = 18;
const GRENDEL = 19;
const JELLEYE = 20;
const ARMADODO = 23;
const SQUALL = 109;

/** In each example, only the rule that it explains can capture the cards. */
export const RULE_EXAMPLES = {
  capture: {
    start: boardOf({ 5: [JELLEYE, 'rival'], 7: [BLOOD_SOUL, 'rival'] }),
    rules: [],
    card: GRENDEL,
    goal: 4,
  },
  same: {
    start: boardOf({ 1: [GLACIAL_EYE, 'rival'], 3: [THRUSTAEVIS, 'rival'] }),
    rules: ['same'],
    card: CATERCHIPILLAR,
    goal: 4,
  },
  sameOwn: {
    start: boardOf({ 1: [BUEL, 'player'], 3: [GRENDEL, 'rival'] }),
    rules: ['same'],
    card: GAYLA,
    goal: 4,
  },
  plus: {
    start: boardOf({ 5: [JELLEYE, 'rival'], 7: [RED_BAT, 'rival'] }),
    rules: ['plus'],
    card: COCKATRICE,
    goal: 4,
  },
  sameWall: {
    start: boardOf({ 4: [BUEL, 'rival'] }),
    rules: ['same', 'sameWall'],
    card: SQUALL,
    goal: 1,
  },
  combo: {
    start: boardOf({
      1: [GRENDEL, 'rival'],
      2: [GRAT, 'rival'],
      3: [THRUSTAEVIS, 'rival'],
      5: [BLOBRA, 'rival'],
    }),
    rules: ['same'],
    card: CREEPS,
    goal: 0,
  },
} as const satisfies Record<string, RuleExample>;
export type ExampleName = keyof typeof RULE_EXAMPLES;

/** The first cards of the sandbox can make all the rules on its first board. */
export const SANDBOX = {
  start: boardOf({
    1: [GLACIAL_EYE, 'rival'],
    3: [THRUSTAEVIS, 'rival'],
    6: [GESPER, 'rival'],
    8: [ARMADODO, 'rival'],
  }),
  rules: ['same', 'plus', 'sameWall'] as const,
};
export const SANDBOX_CARDS = [
  CATERCHIPILLAR,
  GAYLA,
  COCKATRICE,
  CREEPS,
  JELLEYE,
  RED_BAT,
  BUEL,
  SQUALL,
];
