import { describe, expect, it } from 'vitest';
import { Element } from '@/models/element';
import {
  type BoardRule,
  type Cell,
  EMPTY_BOARD,
  type Owner,
  parseBoard,
  playCard,
} from './arena';

/** The numbers of the cards, in the order top, left, right and bottom. */
const GEEZARD = 0; // 1 5 4 1
const FUNGUAR = 1; // 5 3 1 1
const RED_BAT = 3; // 6 2 1 1
const GAYLA = 5; // 2 4 1 4, thunder
const BLOOD_SOUL = 8; // 2 1 1 6
const GRAT = 11; // 7 1 1 3
const GRENDEL = 19; // 4 2 4 5, thunder
const BOMB = 36; // 2 3 7 6, fire
const RUBY_DRAGON = 51; // 7 4 2 7, fire
const CERBERUS = 93; // 7 10 4 6
const SQUALL = 109; // 10 9 4 6

const rival = (id: number): Cell => ({ card: { id, owner: 'rival' } });
const mine = (id: number): Cell => ({ card: { id, owner: 'player' } });
const boardOf = (cells: Record<number, Cell>) =>
  EMPTY_BOARD.map((cell, index) => cells[index] ?? cell);
const play = (
  cells: Record<number, Cell>,
  cell: number,
  id: number,
  rules: BoardRule[] = [],
  owner: Owner = 'player',
) => {
  const result = playCard(boardOf(cells), cell, { id, owner }, new Set(rules));
  return { ...result, causes: Object.fromEntries(result.captures) };
};

it('knows the step and the side of each capture', () => {
  // Grendel takes Gayla and Funguar with Same, and then they take Blood Soul.
  const { turns } = play(
    {
      1: mine(GAYLA),
      5: rival(GAYLA),
      7: rival(FUNGUAR),
      8: rival(BLOOD_SOUL),
    },
    4,
    GRENDEL,
    ['same'],
  );
  expect(turns.get(5)).toEqual({ step: 0, side: 'right' });
  expect(turns.get(7)).toEqual({ step: 0, side: 'bottom' });
  expect(turns.get(8)?.step).toBe(1);
});

describe('the normal comparison', () => {
  it('captures only the lower numbers of the opponent', () => {
    // Squall in the center: top 10 > 1, left 9 > 1, right 4 = 4, bottom 6 > 5.
    const { board, causes } = play(
      { 1: rival(GEEZARD), 3: mine(GRAT), 5: rival(GAYLA), 7: rival(FUNGUAR) },
      4,
      SQUALL,
    );
    expect(causes).toEqual({ 1: 'normal', 7: 'normal' });
    expect(board[1].card?.owner).toBe('player');
    expect(board[5].card?.owner).toBe('rival');
  });

  it('does not start a combo', () => {
    // Red Bat (left 2) is next to Geezard (right 4), which changes its owner.
    const { causes } = play(
      { 1: rival(RED_BAT), 0: rival(GEEZARD), 2: rival(RED_BAT) },
      4,
      SQUALL,
    );
    expect(causes).toEqual({ 1: 'normal' });
  });

  it('works for the two owners', () => {
    expect(play({ 1: mine(GEEZARD) }, 4, SQUALL, [], 'rival').causes).toEqual({
      1: 'normal',
    });
  });
});

describe('the rule Same', () => {
  // Grendel in the center: left 2, right 4, bottom 5.
  const cells = { 5: rival(GAYLA), 7: rival(FUNGUAR) };

  it('captures the cards with equal numbers', () => {
    expect(play(cells, 4, GRENDEL).causes).toEqual({});
    const { causes, matches } = play(cells, 4, GRENDEL, ['same']);
    expect(causes).toEqual({ 5: 'same', 7: 'same' });
    expect([...matches]).toEqual([7, 5]);
  });

  it('counts the cards of the same owner, but needs a card to capture', () => {
    const one = play({ 5: rival(GAYLA), 7: mine(FUNGUAR) }, 4, GRENDEL, [
      'same',
    ]);
    expect(one.causes).toEqual({ 5: 'same' });
    expect(one.matches.size).toBe(2);
    const none = play({ 5: mine(GAYLA), 7: mine(FUNGUAR) }, 4, GRENDEL, [
      'same',
    ]);
    expect(none.matches.size).toBe(0);
  });

  it('captures also the lower numbers next to the card', () => {
    expect(
      play({ ...cells, 3: rival(GRAT) }, 4, GRENDEL, ['same']).causes,
    ).toEqual({ 3: 'same', 5: 'same', 7: 'same' });
  });

  it('starts a combo', () => {
    // Gayla (bottom 4) is above Red Bat (top 6) or Blood Soul (top 2).
    expect(
      play({ ...cells, 8: rival(RED_BAT) }, 4, GRENDEL, ['same']).causes,
    ).toEqual({ 5: 'same', 7: 'same' });
    expect(
      play({ ...cells, 8: rival(BLOOD_SOUL) }, 4, GRENDEL, ['same']).causes,
    ).toEqual({ 5: 'same', 7: 'same', 8: 'combo' });
  });
});

describe('the rule Same Wall', () => {
  // Squall in the first cell: the top is an A at the edge, and the right is 4.
  const cells = { 1: rival(GAYLA) };

  it('counts an edge as an A', () => {
    expect(play(cells, 0, SQUALL, ['same']).causes).toEqual({});
    const { causes, walls } = play(cells, 0, SQUALL, ['same', 'sameWall']);
    expect(causes).toEqual({ 1: 'same' });
    expect(walls).toEqual(['top']);
  });

  it('has no effect without Same', () => {
    expect(play(cells, 0, SQUALL, ['sameWall']).causes).toEqual({});
  });
});

describe('the rule Plus', () => {
  it('captures the cards with equal sums, also with higher numbers', () => {
    // Geezard in the center: top 1 + 6 = 7, bottom 1 + 6 = 7.
    const cells = { 1: rival(CERBERUS), 7: rival(RED_BAT) };
    expect(play(cells, 4, GEEZARD).causes).toEqual({});
    expect(play(cells, 4, GEEZARD, ['plus']).causes).toEqual({
      1: 'plus',
      7: 'plus',
    });
  });

  it('counts the cards of the same owner', () => {
    // Blood Soul below Squall: top 2 + 6 = 8, right 1 + 7 = 8, left 1 + 3 = 4.
    const [TURTAPOD, BLITZ] = [33, 37];
    const { causes, matches, sum } = play(
      { 4: mine(SQUALL), 6: rival(TURTAPOD), 8: rival(BLITZ) },
      7,
      BLOOD_SOUL,
      ['same', 'plus', 'sameWall'],
    );
    expect(causes).toEqual({ 8: 'plus' });
    expect([...matches]).toEqual([4, 8]);
    expect(sum).toBe(8);
  });

  it('uses only the first complete pair', () => {
    // Geezard: top 1 + 6 = 7, bottom 1 + 6 = 7; left 5 + 7 = 12, right 4 + 8 = 12.
    const OILBOYLE = 63; // 1 8 8 4
    const cells = {
      1: rival(CERBERUS),
      7: rival(RED_BAT),
      3: rival(BOMB),
      5: rival(OILBOYLE),
    };
    expect(play(cells, 4, GEEZARD, ['plus']).causes).toEqual({
      1: 'plus',
      7: 'plus',
    });
  });

  it('continues the combo also from the cards of the normal comparison', () => {
    // Geezard makes Plus at the top and the bottom, and its left 5 is higher than 1 of Grat.
    // Then the bottom 3 of Grat is higher than the top 2 of Blood Soul.
    const cells = {
      1: rival(CERBERUS),
      7: rival(RED_BAT),
      3: rival(GRAT),
      6: rival(BLOOD_SOUL),
    };
    expect(play(cells, 4, GEEZARD, ['plus']).causes).toEqual({
      1: 'plus',
      7: 'plus',
      3: 'normal',
      6: 'combo',
    });
  });
});

describe('the rule Elemental', () => {
  const fire = { element: Element.fire };
  it('changes the numbers of the normal comparison', () => {
    // Ruby Dragon has a 7 at the bottom, as Grat at the top.
    expect(play({ 7: rival(GRAT), 4: fire }, 4, RUBY_DRAGON).causes).toEqual(
      {},
    );
    expect(
      play({ 7: rival(GRAT), 4: fire }, 4, RUBY_DRAGON, ['elemental']).causes,
    ).toEqual({ 7: 'normal' });
  });

  it('decreases a card with a different element or without one', () => {
    const cells = { 4: fire, 1: rival(FUNGUAR) };
    // Bomb has the element. The top 2 of Gayla is higher than 1, but not with the decrease.
    expect(play(cells, 4, BOMB, ['elemental']).causes).toEqual({ 1: 'normal' });
    expect(play(cells, 4, GAYLA, []).causes).toEqual({ 1: 'normal' });
    expect(play(cells, 4, GAYLA, ['elemental']).causes).toEqual({});
  });

  it('does not change the numbers of Same', () => {
    const cells = { 5: rival(GAYLA), 7: rival(FUNGUAR), 4: fire };
    expect(play(cells, 4, GRENDEL, ['same', 'elemental']).causes).toEqual({
      5: 'same',
      7: 'same',
    });
  });
});

describe('the board of the storage', () => {
  it('ignores bad data', () => {
    expect(parseBoard(7)).toBe(EMPTY_BOARD);
    expect(
      parseBoard([
        { card: { id: 3, owner: 'rival' }, element: 'fire' },
        { card: { id: 999, owner: 'rival' }, element: 'x' },
        { card: { id: 3, owner: 'x' } },
        null,
        ...Array(5).fill({}),
      ]).slice(0, 4),
    ).toEqual([
      { card: { id: 3, owner: 'rival' }, element: 'fire' },
      {},
      {},
      {},
    ]);
  });
});
