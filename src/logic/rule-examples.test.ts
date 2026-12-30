import { describe, expect, it } from 'vitest';
import { type Cause, modifierOf, playCard, stepsOf } from './arena';
import { cardOf } from './cards';
import {
  type ExampleName,
  RULE_EXAMPLES,
  type RuleExample,
  SANDBOX,
  SANDBOX_CARDS,
} from './rule-examples';

const play = (name: ExampleName, isPlain = false) => {
  const { start, goal, card, rules }: RuleExample = RULE_EXAMPLES[name];
  const placed = { id: card, owner: 'player' as const };
  return playCard(start, goal, placed, new Set(isPlain ? [] : rules));
};

describe('the examples of the rules', () => {
  it.each<[ExampleName, [number, Cause][]]>([
    ['capture', [[7, 'normal']]],
    [
      'same',
      [
        [1, 'same'],
        [3, 'same'],
      ],
    ],
    ['sameOwn', [[3, 'same']]],
    ['sameElemental', []],
    [
      'plus',
      [
        [5, 'plus'],
        [7, 'plus'],
      ],
    ],
    ['plusOwn', [[3, 'plus']]],
    [
      'plusPairs',
      [
        [3, 'plus'],
        [7, 'plus'],
      ],
    ],
    ['plusPairsOwn', [[7, 'plus']]],
    ['sameWall', [[4, 'same']]],
    [
      'combo',
      [
        [1, 'same'],
        [2, 'combo'],
        [3, 'same'],
        [5, 'combo'],
      ],
    ],
    [
      'comboOnly',
      [
        [0, 'combo'],
        [1, 'same'],
        [3, 'same'],
      ],
    ],
    [
      'elemental',
      [
        [1, 'normal'],
        [7, 'normal'],
      ],
    ],
  ])('%s captures the cards of its text', (name, captures) => {
    expect([...play(name).captures].sort(([a], [b]) => a - b)).toEqual(
      captures,
    );
    if (name !== 'capture') expect(play(name, true).captures.size).toBe(0);
  });

  it.each([
    [1, 2, 'same'],
    [3, 6, 'plus'],
  ] as const)(
    'the card of cell %i would capture cell %i with %s in a play',
    (from, to, cause) => {
      const { board } = play('comboOnly');
      const { card } = board[from];
      if (!card) throw new Error('No card');
      const start = board.map((cell, index) => (index === from ? {} : cell));
      const { captures } = playCard(start, from, card, new Set([cause]));
      expect([...captures]).toEqual([[to, cause]]);
    },
  );

  it('has a card that looks equal only because of its element', () => {
    const { board, cell } = play('sameElemental');
    const rules = new Set(RULE_EXAMPLES.sameElemental.rules);
    const [, left] = cardOf(board[cell].card?.id ?? -1).values;
    const [, , right] = cardOf(board[3].card?.id ?? -1).values;
    expect(right).not.toBe(left);
    expect(right + modifierOf(board[3], rules)).toBe(left);
  });

  it('gives the comparisons of a play', () => {
    const lines = (name: ExampleName) =>
      stepsOf(play(name)).map(
        ({ side, own, other, relation, cause, isOwn }) =>
          `${side} ${own} ${relation} ${other} ${cause ?? (isOwn ? 'own' : '-')}`,
      );
    expect(lines('capture')).toEqual([
      'bottom 5 greater 2 normal',
      'right 4 less 7 -',
    ]);
    expect(lines('sameOwn')).toEqual([
      'top 2 equal 2 own',
      'left 4 equal 4 same',
    ]);
    expect(lines('sameElemental')).toEqual([
      'top 4 equal 4 -',
      'left 3 less 4 -',
    ]);
    expect(lines('elemental')).toEqual([
      'top 6 greater 6 normal',
      'bottom 4 greater 5 normal',
      'left 3 equal 4 -',
    ]);
    expect(lines('plus')).toEqual([
      'bottom 2 sum 6 plus',
      'right 1 sum 7 plus',
    ]);
    expect(lines('sameWall')).toEqual([
      'top 10 wall 10 own',
      'bottom 6 equal 6 same',
    ]);
    expect(lines('combo')).toEqual([
      'bottom 5 equal 5 same',
      'right 2 equal 2 same',
      'right 4 greater 1 combo',
      'bottom 3 greater 2 combo',
    ]);
  });

  it('the first cards of the sandbox can make each rule', () => {
    const causes = new Set<Cause>();
    for (const id of SANDBOX_CARDS)
      for (const [cell, { card }] of SANDBOX.start.entries())
        if (!card)
          for (const cause of playCard(
            SANDBOX.start,
            cell,
            { id, owner: 'player' },
            new Set(SANDBOX.rules),
          ).captures.values())
            causes.add(cause);
    expect([...causes].sort()).toEqual(['combo', 'normal', 'plus', 'same']);
  });
});
