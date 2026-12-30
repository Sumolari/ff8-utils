import { describe, expect, it } from 'vitest';
import { cardsWon, TRADE_SCORES } from './trade-rules';

describe('the trade rules', () => {
  it.each([
    ['one', [0, 1, 1, 1]],
    ['diff', [0, 2, 4, 5]],
    ['all', [0, 5, 5, 5]],
  ] as const)('%s gives the cards of the hand of the loser', (rule, cards) => {
    expect(TRADE_SCORES.map((score) => cardsWon(rule, score))).toEqual(cards);
  });

  it('Diff never gives more cards than the hand of the loser has', () => {
    expect([9, 10].map((score) => cardsWon('diff', score))).toEqual([5, 5]);
  });
});
