import { CARDS, isUnique, levelOfCard } from './cards';
import type { Match } from './solver';

/** A set of possible hands of the rival: with its unique card, or without it. */
export interface HandGroup {
  /** The probability that the game deals a hand of this group. */
  probability: number;
  size: number;
}
interface Hands extends HandGroup {
  /** The first `size` indexes give all the hands of the group, in a mixed order. */
  at: (
    index: number,
    random: () => number,
  ) => { hand: number[]; weight: number };
}

const combinations = (count: number, size: number) => {
  let result = 1;
  for (let index = 1; index <= size; index++)
    result = (result * (count - size + index)) / index;
  return Math.round(result);
};

/** The combination number `rank` of `size` numbers under `count`. */
const combinationAt = (rank: number, count: number, size: number) => {
  const chosen: number[] = [];
  for (let next = 0; chosen.length < size; next++) {
    const others = combinations(count - next - 1, size - chosen.length - 1);
    if (rank < others) chosen.push(next);
    else rank -= others;
  }
  return chosen;
};

const ROUND_KEYS = [0x9e3779b1, 0x85ebca77, 0xc2b2ae3d, 0x27d4eb2f];
/** A Feistel network: each index under `size` gives a different number under `size`. */
const mixed = (index: number, size: number) => {
  let bits = 1;
  while (4 ** bits < size) bits++;
  const half = 2 ** bits;
  let value = index;
  do {
    let left = Math.floor(value / half);
    let right = value % half;
    for (const key of ROUND_KEYS) {
      let hash = Math.imul(right + 1, key);
      hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
      hash = (hash ^ (hash >>> 13)) >>> 0;
      [left, right] = [right, (left ^ (hash % half)) >>> 0];
    }
    value = left * half + right;
  } while (value >= size);
  return value;
};

/** The game deals one card after another, so the probability of a hand is the sum for all the orders. */
const chanceOf = (chances: number[], left: number): number => {
  if (!chances.length) return 1;
  return chances.reduce(
    (sum, chance, index) =>
      sum +
      (chance / left) * chanceOf(chances.toSpliced(index, 1), left - chance),
    0,
  );
};

export const createHands = (match: Match): Hands[] => {
  const { levels, rivalHand, unique, unknown } = match;
  const chances = new Map<number, number>();
  for (const level of levels) {
    const cards = CARDS.filter(
      ({ id }) => levelOfCard(id) === level && !isUnique(id),
    );
    for (const { id } of cards)
      chances.set(id, 1 / (levels.length * cards.length));
  }
  let left = 1;
  for (const id of new Set(rivalHand)) {
    left -= chances.get(id) ?? 0;
    chances.delete(id);
  }
  const pool = [...chances.keys()];
  const groupOf = (certain: number[], probability: number): Hands => {
    const count = unknown - certain.length;
    const size = combinations(pool.length, count);
    return {
      probability,
      size,
      at: (index, random) => {
        const rank = mixed(index % size, size);
        const cards = combinationAt(rank, pool.length, count).map(
          (place) => pool[place],
        );
        const weight = chanceOf(
          cards.map((id) => chances.get(id) as number),
          left,
        );
        const dealt = cards
          .map((id) => ({ id, order: random() }))
          .toSorted((a, b) => a.order - b.order)
          .map(({ id }) => id);
        return { hand: [...rivalHand, ...certain, ...dealt], weight };
      },
    };
  };
  const percent = unique && unknown ? unique.percent : 0;
  return [
    ...(unique && percent ? [groupOf([unique.id], percent / 100)] : []),
    ...(percent < 100 ? [groupOf([], 1 - percent / 100)] : []),
  ];
};
