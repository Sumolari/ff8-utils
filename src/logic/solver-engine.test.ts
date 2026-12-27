import { expect, it } from 'vitest';
import { ALL_ELEMENTS } from '@/models/element';
import {
  BOARD_RULES,
  type Board,
  type BoardRule,
  EMPTY_BOARD,
  playCard,
} from './arena';
import { CARD_AI } from './card-players';
import { CARDS, cardOf } from './cards';
import { randomFrom } from './solver';
import answers from './solver-answers.json' with { type: 'json' };
import { createEngine, type EngineMatch } from './solver-engine';

const randomMatch = (random: () => number, onBoard: number) => {
  const pick = <T>(list: readonly T[]) =>
    list[Math.floor(random() * list.length)];
  const rules = new Set(BOARD_RULES.filter(() => random() < 0.6));
  const elements = EMPTY_BOARD.map(() =>
    random() < 0.3 ? pick(ALL_ELEMENTS) : undefined,
  );
  const ids = Array.from({ length: 10 }, () => pick(CARDS).id);
  const cells = EMPTY_BOARD.map((_, cell) => ({ cell, order: random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, onBoard)
    .map(({ cell }) => cell);
  const placed = cells.map((cell, index) => ({
    cell,
    id: ids[index],
    isUser: random() < 0.5,
  }));
  const isUserFirst = random() < 0.5;
  const users = Math.ceil((onBoard + (isUserFirst ? 0 : -1)) / 2);
  const rest = ids.slice(onBoard);
  const hand = rest.slice(0, 5 - users);
  const rivalHand = rest.slice(5 - users);
  const board: Board = elements.map((element, cell) => {
    const entry = placed.find((other) => other.cell === cell);
    const owner = entry?.isUser ? ('player' as const) : ('rival' as const);
    return { element, ...(entry && { card: { id: entry.id, owner } }) };
  });
  const match: EngineMatch = {
    rules: Object.fromEntries(
      BOARD_RULES.map((rule) => [rule, rules.has(rule)]),
    ) as Record<BoardRule, boolean>,
    elements,
    hand: hand.map(cardOf),
    rivalHand: rivalHand.map(cardOf),
    pool: [],
    unknown: 0,
    board: placed.map(({ id, ...entry }) => ({ ...entry, card: cardOf(id) })),
    isUserFirst,
  };
  return { match, board, rules, hand, rivalHand };
};

it('makes the same captures as the rules of the simulator', () => {
  const random = randomFrom(7);
  for (let time = 0; time < 4000; time++) {
    const { match, board, rules, hand, rivalHand } = randomMatch(
      random,
      Math.floor(random() * 9),
    );
    const engine = createEngine(match);
    const isUser = engine.isUserTurn(engine.start);
    const owner = isUser ? 'player' : 'rival';
    for (const move of engine.movesAt(engine.start)) {
      const id = (isUser ? hand : rivalHand)[move.card];
      const { board: after } = playCard(board, move.cell, { id, owner }, rules);
      const owners = after.reduce(
        (mask, { card }, cell) =>
          card?.owner === 'player' ? mask | (1 << cell) : mask,
        0,
      );
      expect(engine.after(move, engine.start, (next) => next.owners)).toBe(
        owners,
      );
    }
  }
});

it('finds the same winner as a search without tricks', () => {
  const random = randomFrom(11);
  for (let time = 0; time < 300; time++) {
    const { match } = randomMatch(random, 5);
    const engine = createEngine(match);
    const search = (position: typeof engine.start): boolean => {
      if (position.ply === 9) return engine.isWin(position);
      const isUser = engine.isUserTurn(position);
      const results = engine
        .movesAt(position)
        .map((move) => engine.after(move, position, search));
      return isUser ? results.includes(true) : !results.includes(false);
    };
    expect(engine.isWin(engine.start)).toBe(search(engine.start));
  }
});

it('checks all the cards of the pool, also without the ones that it skips', () => {
  const random = randomFrom(5);
  for (let time = 0; time < 60; time++) {
    const { match } = randomMatch(random, 5);
    const unknown = Math.min(2, match.rivalHand.length);
    const pool = match.rivalHand.concat(
      Array.from({ length: 4 }, () => CARDS[Math.floor(random() * 77)]),
    );
    const cards = pool.map((card) => ({ ...card }));
    const engine = createEngine({
      ...match,
      rivalHand: match.rivalHand.slice(unknown),
      pool: cards,
      unknown,
    });
    // A hand of the pool that beats the user is a proof against a certain victory.
    const isCertain = engine.isWin(engine.start);
    if (!isCertain) continue;
    for (const [first, card] of cards.entries())
      for (const other of cards.slice(first + 1)) {
        const dealt = createEngine({
          ...match,
          rivalHand: [
            ...match.rivalHand.slice(unknown),
            ...[card, other].slice(0, unknown),
          ],
        });
        expect(dealt.isWin(dealt.start)).toBe(true);
      }
  }
});

it('gives the answers of the code of the game', () => {
  for (const example of answers) {
    const { board, hand, rivalHand, search, strategy } = example;
    const cardsOf = (ids: number[]) => ids.map((id) => cardOf(id));
    const engine = createEngine({
      rules: {
        same: example.rules.includes('same'),
        plus: example.rules.includes('plus'),
        sameWall: example.rules.includes('sameWall'),
        elemental: example.rules.includes('elemental'),
      },
      elements: example.elements.map((name) =>
        ALL_ELEMENTS.find((element) => element === name),
      ),
      hand: cardsOf(hand),
      rivalHand: cardsOf(rivalHand),
      pool: [],
      unknown: 0,
      board: board.map(({ id, ...placed }) => ({
        ...placed,
        card: cardOf(id),
      })),
      isUserFirst: example.isUserFirst,
      seen: CARDS,
    });
    const answer = engine.answer(engine.start, {
      depth: CARD_AI.search[search][8 - board.length],
      weights: CARD_AI.strategy[strategy],
      guess: example.guess,
      random: () => 0,
    });
    expect(answer).toEqual(example.answer);
  }
});

it('knows that a weaker card can be better for the rival', () => {
  const winsAgainst = (pool: number[], rivalHand: number[]) => {
    const engine = createEngine({
      rules: { same: false, plus: false, sameWall: false, elemental: false },
      elements: Array(9).fill(undefined),
      hand: [64, 8, 108, 46].map(cardOf),
      rivalHand: rivalHand.map(cardOf),
      pool: pool.map(cardOf),
      unknown: pool.length ? 1 : 0,
      board: [
        { card: cardOf(89), isUser: false, cell: 8 },
        { card: cardOf(76), isUser: false, cell: 1 },
        { card: cardOf(39), isUser: false, cell: 0 },
      ],
      isUserFirst: false,
    });
    return engine.isWin(engine.start);
  };
  expect(winsAgainst([], [71, 50, 69])).toBe(true);
  expect(winsAgainst([], [17, 50, 69])).toBe(false);
  expect(winsAgainst([17, 71], [50, 69])).toBe(false);
});
