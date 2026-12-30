import { Element } from '@/models/element';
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

const boardOf = (
  cards: Record<number, [id: number, owner: Owner, element?: Element]>,
  elements: Record<number, Element> = {},
): Board =>
  EMPTY_BOARD.map((_, cell) => {
    if (!cards[cell]) return elements[cell] ? { element: elements[cell] } : {};
    const [id, owner, element] = cards[cell];
    const card: PlacedCard = { id, owner };
    return { card, element };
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
const BELHELMEL = 15;
const CACTUAR = 30;
const WENDIGO = 38;
const ELASTOID = 48;
const WEDGE_BIGGS = 54;
const FUJIN_RAIJIN = 55;
const GARGANTUA = 69;
const MOBILE_TYPE_8 = 70;
const RED_GIANT = 74;
const CATOBLEPAS = 75;
const GEEZARD = 0;
const FUNGUAR = 1;
const BITE_BUG = 2;
const MESMERIZE = 13;
const TONBERRY = 31;
const KRYSTA = 65;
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
  /** The change of the element makes the numbers 3 and 4 look equal, but Same compares the printed ones. */
  sameElemental: {
    start: boardOf({
      1: [GLACIAL_EYE, 'rival'],
      3: [BELHELMEL, 'rival', Element.wind],
    }),
    rules: ['same', 'elemental'],
    card: CATERCHIPILLAR,
    goal: 4,
  },
  plus: {
    start: boardOf({ 5: [JELLEYE, 'rival'], 7: [RED_BAT, 'rival'] }),
    rules: ['plus'],
    card: COCKATRICE,
    goal: 4,
  },
  plusOwn: {
    start: boardOf({
      1: [BLOOD_SOUL, 'player'],
      3: [MOBILE_TYPE_8, 'rival'],
      5: [WEDGE_BIGGS, 'rival'],
    }),
    rules: ['plus'],
    card: GESPER,
    goal: 4,
  },
  /** Two pairs, and all the cards are of the opponent. */
  plusPairs: {
    start: boardOf({
      1: [CACTUAR, 'rival'],
      3: [FUJIN_RAIJIN, 'rival'],
      5: [BLOBRA, 'rival'],
      7: [RED_GIANT, 'rival'],
    }),
    rules: ['plus'],
    card: BELHELMEL,
    goal: 4,
  },
  /** The pair that counts has a card of the user, so the other pair would be better. */
  plusPairsOwn: {
    start: boardOf({
      1: [CATOBLEPAS, 'player'],
      3: [GARGANTUA, 'rival'],
      5: [ELASTOID, 'rival'],
      7: [WENDIGO, 'rival'],
    }),
    rules: ['plus'],
    card: CATERCHIPILLAR,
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
  /** The captured cards would make Same (cell 2) and Plus (cell 6) in a play. */
  comboOnly: {
    start: boardOf({
      0: [BITE_BUG, 'rival'],
      1: [MESMERIZE, 'rival'],
      2: [CACTUAR, 'rival'],
      3: [GEEZARD, 'rival'],
      6: [KRYSTA, 'rival'],
    }),
    rules: ['same', 'plus'],
    card: TONBERRY,
    goal: 4,
  },
  /** The played card gets +1 and the card below it gets −1. Without the elements, it captures nothing. */
  elemental: {
    start: boardOf(
      {
        1: [BLOOD_SOUL, 'rival'],
        3: [GEEZARD, 'rival'],
        7: [FUNGUAR, 'rival', Element.fire],
      },
      { 4: Element.ice },
    ),
    rules: ['elemental'],
    card: GLACIAL_EYE,
    goal: 4,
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
