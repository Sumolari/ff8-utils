export const TRADE_RULES = ['one', 'diff', 'direct', 'all'] as const;
export type TradeRule = (typeof TRADE_RULES)[number];

const HAND_SIZE = 5;
const CARD_COUNT = 2 * HAND_SIZE;
export const rivalScore = (score: number) => CARD_COUNT - score;

/** The scores of the winner with different results. With more points, the results are the same as with the last one. */
export const TRADE_SCORES = [5, 6, 7, 8];
export const HIGHEST_TRADE_SCORE = Math.max(...TRADE_SCORES);

/**
 * The number of cards that the winner takes from the hand of the loser, as the function 0x800a18d0 of the disc
 * calculates it. The README of the data mining tool has the details.
 */
export function cardsWon(
  rule: Exclude<TradeRule, 'direct'>,
  score: number,
): number {
  const difference = score - rivalScore(score);
  if (difference === 0) return 0;
  if (rule === 'one') return 1;
  return rule === 'all' ? HAND_SIZE : Math.min(difference, HAND_SIZE);
}
