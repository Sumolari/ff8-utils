import type { Element } from '@/models/element';

/**
 * The search of the match solver. It does the same as `playCard`, but on numbers and typed arrays,
 * because it plays millions of cards. A unit test compares the two.
 */
export interface EngineCard {
  /** Top, left, right and bottom. */
  values: readonly number[];
  element?: Element;
  /** The strength that the card game gives to the card. */
  power?: number;
}
export interface EngineRules {
  same: boolean;
  plus: boolean;
  sameWall: boolean;
  elemental: boolean;
}
/** What the user wants to get. A usual victory has a score of 6 and no other condition. */
export interface Goal {
  /** The least score of the user. */
  score: number;
  /** The cards that the user must own at the end, together with all the cards of its hand. */
  kept?: {
    /** The cells of the board where these cards are. */
    cells: number[];
    /** The index in the hand of the rival of a card that the user must also capture. */
    rivalCard?: number;
  };
}
export interface EngineMatch {
  rules: EngineRules;
  elements: readonly (Element | undefined)[];
  /** The cards of the user that are not on the board. */
  hand: readonly EngineCard[];
  /** The cards that the rival has for sure and that are not on the board. */
  rivalHand: readonly EngineCard[];
  /** The cards that can be in the other places of the hand of the rival. */
  pool: readonly EngineCard[];
  /** How many cards of the rival are unknown. */
  unknown: number;
  board: readonly { card: EngineCard; isUser: boolean; cell: number }[];
  isUserFirst: boolean;
  /** Without it, the user wants a victory. */
  goal?: Goal;
  /** All the cards that a player can imagine in the hand of the user. */
  seen?: readonly EngineCard[];
}
export interface Move {
  /** The index in the hand. For the rival, the cards of the pool come after the ones of the hand. */
  card: number;
  cell: number;
}

/** The numbers that the game uses to compare the results of the plays. 1 is 4096. */
export interface PlayerWeights {
  tile: number;
  cardPower: number;
  randomness: number;
  ownTurn: number;
  hand: number;
}
export interface PlayerView {
  /** How many plays the player looks ahead. */
  depth: number;
  weights: PlayerWeights;
  /** The cards that the player thinks that the user has: indexes in `seen`. Without it, the real ones. */
  guess?: readonly number[];
  random: () => number;
}

const ONE = 4096;
const CELLS = 9;
const HIGHEST = 10;
const FULL = 511;
const HAND_LIMIT = 5;
const TABLE_BITS = 20;
const TABLE_SIZE = 1 << TABLE_BITS;
/** The user needs more than half of the ten cards. */
export const VICTORY_SCORE = 6;
/** It separates the positions of `couldWin` from the ones of `isWin` in the table. */
const TOGETHER = 0x5bd1e995;

/** The search needs more plays than it can try. */
export class SearchLimit extends Error {}

/** For each cell: the next cells, the side that touches each one and the opposite side. Order: top, bottom, left, right. */
const NEXT: number[][] = Array.from({ length: CELLS }, (_, cell) => {
  const x = cell % 3;
  return [
    ...(cell > 2 ? [cell - 3, 0, 3] : []),
    ...(cell < 6 ? [cell + 3, 3, 0] : []),
    ...(x > 0 ? [cell - 1, 1, 2] : []),
    ...(x < 2 ? [cell + 1, 2, 1] : []),
  ];
});
/** The cells next to each cell, as bits. */
const AROUND = NEXT.map((next) =>
  next.reduce((mask, cell, i) => (i % 3 ? mask : mask | (1 << cell)), 0),
);
/** The sides of each cell at the edge of the board. */
const EDGES = NEXT.map((next) =>
  [0, 1, 2, 3].filter(
    (side) => !next.some((value, i) => i % 3 === 1 && value === side),
  ),
);
const BITS = Uint8Array.from(
  { length: FULL + 1 },
  (_, mask) => mask.toString(2).replaceAll('0', '').length,
);

/** A table of the known positions, which all the searches of a worker share. */
const keys = new Int32Array(TABLE_SIZE);
const results = new Int32Array(TABLE_SIZE);
let salt = 1;

const scramble = (seed: number) => {
  let value = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 13), 0x3243f6a9);
  return value ^ (value >>> 16);
};
const MAX_CARDS = 128;
const placeKeys = Int32Array.from({ length: 2 * MAX_CARDS * CELLS }, (_, i) =>
  scramble(i + 0x1234567),
);
const ownerKeys = Int32Array.from({ length: 2 * (FULL + 1) }, (_, i) =>
  scramble(i + 0x7654321),
);

export const createEngine = (match: EngineMatch) => {
  const { rules, elements, hand, rivalHand, pool, isUserFirst } = match;
  const placed = match.board;
  const cards = [
    ...hand,
    ...rivalHand,
    ...pool,
    ...placed.map(({ card }) => card),
    ...(match.seen ?? []),
  ];
  const userEnd = hand.length;
  const knownEnd = userEnd + rivalHand.length;
  const rivalEnd = knownEnd + pool.length;
  const seenStart = rivalEnd + placed.length;
  const values = new Int8Array(cards.length * 4);
  const changes = new Int8Array(cards.length * CELLS);
  for (const [index, card] of cards.entries()) {
    values.set(card.values, index * 4);
    if (rules.elemental)
      for (const [cell, element] of elements.entries())
        if (element)
          changes[index * CELLS + cell] = card.element === element ? 1 : -1;
  }
  const at = new Int16Array(CELLS).fill(-1);
  const used = new Uint8Array(cards.length);
  const history = new Int32Array(rivalEnd * CELLS);
  const hasSpecial = rules.same || rules.plus;
  const firstPly = placed.length;
  const secondCard = isUserFirst ? 0 : 1;
  let startOwners = 0;
  let startFilled = 0;
  let nodes = 0;
  let limit = Number.POSITIVE_INFINITY;
  salt = scramble(salt + 0x9e37);

  for (const [index, { cell, isUser }] of placed.entries()) {
    at[cell] = rivalEnd + index;
    startFilled |= 1 << cell;
    if (isUser) startOwners |= 1 << cell;
  }

  /** Captures the next cards with a lower number. `owners` has a bit for each card of the user. */
  const compare = (cell: number, owners: number, isUser: boolean) => {
    const next = NEXT[cell];
    const card = at[cell];
    const change = changes[card * CELLS + cell];
    let taken = 0;
    for (let i = 0; i < next.length; i += 3) {
      const other = next[i];
      const otherCard = at[other];
      if (otherCard < 0 || ((owners >> other) & 1) === (isUser ? 1 : 0))
        continue;
      if (
        values[card * 4 + next[i + 1]] + change >
        values[otherCard * 4 + next[i + 2]] + changes[otherCard * CELLS + other]
      )
        taken |= 1 << other;
    }
    return taken;
  };

  const special = (cell: number, owners: number, isUser: boolean) => {
    const next = NEXT[cell];
    const card = at[cell];
    const rivals = isUser ? ~owners : owners;
    let taken = 0;
    if (rules.same) {
      let equal = 0;
      let lower = 0;
      for (let i = 0; i < next.length; i += 3) {
        const otherCard = at[next[i]];
        if (otherCard < 0) continue;
        const own = values[card * 4 + next[i + 1]];
        const other = values[otherCard * 4 + next[i + 2]];
        if (own === other) equal++;
        if (own >= other) lower |= 1 << next[i];
      }
      if (rules.sameWall)
        for (const side of EDGES[cell])
          if (values[card * 4 + side] === HIGHEST) equal++;
      if (equal > 1) taken = lower & rivals;
    }
    if (rules.plus) {
      let most = 1;
      let group = 0;
      // The first group that gets the largest number of cards is the one that counts.
      for (let i = 0; i < next.length; i += 3) {
        if (at[next[i]] < 0) continue;
        const sum =
          values[card * 4 + next[i + 1]] +
          values[at[next[i]] * 4 + next[i + 2]];
        let count = 1;
        let mask = 1 << next[i];
        for (let j = 0; j < i; j += 3) {
          if (at[next[j]] < 0) continue;
          if (
            values[card * 4 + next[j + 1]] +
              values[at[next[j]] * 4 + next[j + 2]] ===
            sum
          ) {
            count++;
            mask |= 1 << next[j];
          }
        }
        if (count > most) {
          most = count;
          group = mask;
        }
      }
      taken |= group & rivals & ~taken;
    }
    return taken;
  };

  /** Returns the owners after a card goes to a cell. The card must already be in `at`. */
  const ownersAfter = (cell: number, before: number, isUser: boolean) => {
    let owners = isUser ? before | (1 << cell) : before;
    const flip = (mask: number) => {
      owners = isUser ? owners | mask : owners & ~mask;
    };
    if (!hasSpecial) {
      flip(compare(cell, owners, isUser));
      return owners;
    }
    const bySpecial = special(cell, owners, isUser);
    flip(bySpecial);
    const normal = compare(cell, owners, isUser);
    flip(normal);
    if (!bySpecial) return owners;
    let active = bySpecial | normal;
    while (active) {
      let next = 0;
      for (let from = 0; from < CELLS; from++) {
        if (!((active >> from) & 1)) continue;
        const taken = compare(from, owners, isUser);
        flip(taken);
        next |= taken;
      }
      active = next;
    }
    return owners;
  };

  const isStronger = (card: number, other: number) => {
    let isEqual = true;
    for (let cell = 0; cell < CELLS; cell++)
      for (let side = 0; side < 4; side++) {
        const difference =
          values[card * 4 + side] +
          changes[card * CELLS + cell] -
          values[other * 4 + side] -
          changes[other * CELLS + cell];
        if (difference < 0) return false;
        if (difference > 0) isEqual = false;
      }
    return !isEqual || card < other;
  };
  /**
   * Without the special rules, a card with higher numbers is better for the last play of the rival,
   * so the other ones of the pool are not necessary. This is false before: if the user captures the
   * strong card, it is more difficult for the rival to take it back.
   */
  const better = cards.map((_, card) =>
    hasSpecial || card < knownEnd || card >= rivalEnd
      ? []
      : pool
          .map((_, index) => knownEnd + index)
          .filter((other) => other !== card && isStronger(other, card)),
  );
  const isUseless = (card: number, unknown: number) => {
    const others = better[card];
    if (others.length < unknown) return false;
    let free = 0;
    for (const other of others)
      if (!used[other] && ++free >= unknown) return true;
    return false;
  };

  const isUserTurn = (ply: number) => (ply % 2 === 0) === isUserFirst;

  /** The possible plays of each depth, in the order of their quality. */
  const lists = Array.from({ length: CELLS }, () => ({
    moves: new Int32Array(rivalEnd * CELLS),
    owners: new Int32Array(rivalEnd * CELLS),
    scores: new Int32Array(rivalEnd * CELLS),
  }));

  const listMoves = (
    ply: number,
    filled: number,
    owners: number,
    unknown: number,
  ) => {
    const isUser = isUserTurn(ply);
    const { moves, owners: after, scores } = lists[ply];
    const from = isUser ? 0 : userEnd;
    const to = isUser ? userEnd : unknown > 0 ? rivalEnd : knownEnd;
    const own = isUser ? BITS[owners] : ply - BITS[owners];
    let count = 0;
    for (let cell = 0; cell < CELLS; cell++) {
      if ((filled >> cell) & 1) continue;
      for (let card = from; card < to; card++) {
        if (used[card]) continue;
        at[cell] = card;
        const next = ownersAfter(cell, owners, isUser);
        const gain = (isUser ? BITS[next] : ply + 1 - BITS[next]) - own;
        const score = (gain << 24) + history[card * CELLS + cell];
        // Insertion: the lists are short and the best plays are usually first.
        let place = count++;
        while (place > 0 && scores[place - 1] < score) {
          scores[place] = scores[place - 1];
          moves[place] = moves[place - 1];
          after[place] = after[place - 1];
          place--;
        }
        scores[place] = score;
        moves[place] = card * CELLS + cell;
        after[place] = next;
      }
      at[cell] = -1;
    }
    return count;
  };

  const { kept, score: neededScore } = match.goal ?? { score: VICTORY_SCORE };
  const isKept = cards.map((_, card) => kept !== undefined && card < userEnd);
  for (const cell of kept?.cells ?? []) isKept[at[cell]] = true;
  const rivalCard =
    kept?.rivalCard === undefined ? -1 : userEnd + kept.rivalCard;

  /** Did the user get its goal? The board must be full. */
  const isWon = (owners: number) => {
    if (BITS[owners] + secondCard < neededScore) return false;
    if (!kept) return true;
    let isCaptured = rivalCard < 0;
    for (let cell = 0; cell < CELLS; cell++) {
      const card = at[cell];
      if ((owners >> cell) & 1) isCaptured ||= card === rivalCard;
      else if (isKept[card]) return false;
    }
    return isCaptured;
  };

  const hasLastWin = (
    cell: number,
    owners: number,
    unknown: number,
  ): boolean => {
    const isUser = isUserTurn(CELLS - 1);
    const to = isUser ? userEnd : unknown > 0 ? rivalEnd : knownEnd;
    for (let card = isUser ? 0 : userEnd; card < to; card++) {
      if (used[card] || (card >= knownEnd && isUseless(card, 1))) continue;
      at[cell] = card;
      const isWin = isWon(ownersAfter(cell, owners, isUser));
      at[cell] = -1;
      if (isWin === isUser) return isUser;
    }
    return !isUser;
  };

  /** The last two plays are the most frequent ones, and it is faster not to sort or remember them. */
  const winsLastTwo = (filled: number, owners: number, unknown: number) => {
    const isUser = isUserTurn(CELLS - 2);
    const to = isUser ? userEnd : unknown > 0 ? rivalEnd : knownEnd;
    const free = FULL & ~filled;
    const last = 31 - Math.clz32(free);
    const first = 31 - Math.clz32(free & ~(1 << last));
    for (let turn = 0; turn < 2; turn++) {
      const cell = turn ? last : first;
      const other = turn ? first : last;
      for (let card = isUser ? 0 : userEnd; card < to; card++) {
        if (used[card] || (card >= knownEnd && isUseless(card, unknown)))
          continue;
        at[cell] = card;
        used[card] = 1;
        const isWin = hasLastWin(
          other,
          ownersAfter(cell, owners, isUser),
          card >= knownEnd ? unknown - 1 : unknown,
        );
        used[card] = 0;
        at[cell] = -1;
        if (isWin === isUser) return isUser;
      }
    }
    return !isUser;
  };

  /** Is there a way for the user to get the goal, for all the possible plays of the rival? */
  const wins = (
    ply: number,
    filled: number,
    owners: number,
    unknown: number,
    low: number,
    high: number,
  ): boolean => {
    if (ply === CELLS) return isWon(owners);
    if (++nodes > limit) throw new SearchLimit();
    if (ply === CELLS - 1)
      return hasLastWin(31 - Math.clz32(FULL & ~filled), owners, unknown);
    if (ply === CELLS - 2) return winsLastTwo(filled, owners, unknown);
    const key = low ^ ownerKeys[2 * owners] ^ salt;
    const check = (high ^ ownerKeys[2 * owners + 1]) & ~3;
    const slot = key >>> (32 - TABLE_BITS);
    if (keys[slot] === key && (results[slot] & ~3) === check)
      return (results[slot] & 1) === 1;

    const isUser = isUserTurn(ply);
    const count = listMoves(ply, filled, owners, unknown);
    const { moves, owners: after } = lists[ply];
    let result = !isUser;
    for (let i = 0; i < count; i++) {
      const move = moves[i];
      const card = (move / CELLS) | 0;
      const cell = move - card * CELLS;
      at[cell] = card;
      used[card] = 1;
      const isWin = wins(
        ply + 1,
        filled | (1 << cell),
        after[i],
        card >= knownEnd ? unknown - 1 : unknown,
        low ^ placeKeys[2 * move],
        high ^ placeKeys[2 * move + 1],
      );
      used[card] = 0;
      at[cell] = -1;
      if (isWin === isUser) {
        result = isUser;
        history[move] += (CELLS - ply) * (CELLS - ply);
        break;
      }
    }
    keys[slot] = key;
    results[slot] = check | 2 | (result ? 1 : 0);
    return result;
  };

  /** Is there a way for the user to get the goal if the rival helps? */
  const couldWin = (
    ply: number,
    filled: number,
    owners: number,
    unknown: number,
    low: number,
    high: number,
  ): boolean => {
    if (ply === CELLS) return isWon(owners);
    if (++nodes > limit) throw new SearchLimit();
    const key = low ^ ownerKeys[2 * owners] ^ salt ^ TOGETHER;
    const check = (high ^ ownerKeys[2 * owners + 1]) & ~3;
    const slot = key >>> (32 - TABLE_BITS);
    // Only the positions without a win are in the table: a win stops the search.
    if (keys[slot] === key && (results[slot] & ~3) === check) return false;
    const count = listMoves(ply, filled, owners, unknown);
    const { moves, owners: after } = lists[ply];
    const isUser = isUserTurn(ply);
    for (let i = 0; i < count; i++) {
      const index = isUser ? i : count - 1 - i;
      const move = moves[index];
      const card = (move / CELLS) | 0;
      const cell = move - card * CELLS;
      at[cell] = card;
      used[card] = 1;
      const isWin = couldWin(
        ply + 1,
        filled | (1 << cell),
        after[index],
        card >= knownEnd && !isUser ? unknown - 1 : unknown,
        low ^ placeKeys[2 * move],
        high ^ placeKeys[2 * move + 1],
      );
      used[card] = 0;
      at[cell] = -1;
      if (isWin) return true;
    }
    keys[slot] = key;
    results[slot] = check | 2;
    return false;
  };

  // The bounds of the game stay from one branch to the next one, and it uses the last value and not the
  // best one. This changes some plays, so the search here does the same.
  const bounds = new Float64Array(CELLS + 1);
  const hasBound = new Uint8Array(CELLS + 1);
  let ownResult = 0;
  let otherResult = 0;
  let chosen = -1;

  /**
   * The cards next to each free cell, for each level of `look`. All the plays of a level compare
   * with the same cards, so it is faster to read them only once.
   */
  const nearCount = new Uint8Array(CELLS * CELLS);
  const nearHasRival = new Uint8Array(CELLS * CELLS);
  const nearBit = new Int32Array(4 * CELLS * CELLS);
  const nearSide = new Uint8Array(4 * CELLS * CELLS);
  const nearValue = new Int8Array(4 * CELLS * CELLS);
  const nearStrength = new Int8Array(4 * CELLS * CELLS);
  const nearIsRival = new Uint8Array(4 * CELLS * CELLS);
  const freeCells = new Uint8Array(CELLS * CELLS);
  /** The captures of the last level before the previous play, for each card of the list and cell. */
  const before = new Int32Array(HAND_LIMIT * CELLS);
  const { plus: hasPlus, same: hasSame, sameWall: hasSameWall } = rules;
  const readNear = (
    level: number,
    cells: number,
    users: number,
    isUser: boolean,
    changed = FULL,
  ) => {
    const mover = isUser ? 1 : 0;
    let free = level * CELLS;
    for (let cell = 0; cell < CELLS; cell++) {
      if ((cells >> cell) & 1) continue;
      freeCells[free++] = cell;
      if (!((changed >> cell) & 1)) continue;
      const place = level * CELLS + cell;
      const next = NEXT[cell];
      let count = 0;
      let hasRival = 0;
      for (let i = 0; i < next.length; i += 3) {
        const other = next[i];
        if (!((cells >> other) & 1)) continue;
        const card = at[other];
        const slot = place * 4 + count++;
        const isRival = ((users >> other) & 1) === mover ? 0 : 1;
        const value = values[card * 4 + next[i + 2]];
        hasRival |= isRival;
        nearBit[slot] = 1 << other;
        nearSide[slot] = next[i + 1];
        nearValue[slot] = value;
        nearStrength[slot] = value + changes[card * CELLS + other];
        nearIsRival[slot] = isRival;
      }
      nearCount[place] = count;
      nearHasRival[place] = hasRival;
    }
    return free;
  };
  const BY_SPECIAL = 1 << CELLS;
  /** The captures of `special` and `compare` together. */
  const takenNear = (place: number, cell: number, card: number) => {
    if (!nearHasRival[place]) return 0;
    const start = place * 4;
    const end = start + nearCount[place];
    const own = card * 4;
    const change = changes[card * CELLS + cell];
    let taken = 0;
    for (let i = start; i < end; i++)
      if (
        nearIsRival[i] &&
        values[own + nearSide[i]] + change > nearStrength[i]
      )
        taken |= nearBit[i];
    if (!hasSpecial) return taken;
    let bySpecial = 0;
    if (hasSame) {
      let equal = 0;
      let lower = 0;
      for (let i = start; i < end; i++) {
        const difference = values[own + nearSide[i]] - nearValue[i];
        if (difference === 0) equal++;
        if (difference >= 0 && nearIsRival[i]) lower |= nearBit[i];
      }
      if (hasSameWall)
        for (const side of EDGES[cell])
          if (values[own + side] === HIGHEST) equal++;
      if (equal > 1) bySpecial = lower;
    }
    if (hasPlus && end - start > 1) {
      let most = 1;
      let group = 0;
      for (let i = start + 1; i < end; i++) {
        const sum = values[own + nearSide[i]] + nearValue[i];
        let count = 1;
        let mask = nearIsRival[i] ? nearBit[i] : 0;
        for (let j = start; j < i; j++)
          if (values[own + nearSide[j]] + nearValue[j] === sum) {
            count++;
            if (nearIsRival[j]) mask |= nearBit[j];
          }
        if (count > most) {
          most = count;
          group = mask;
        }
      }
      bySpecial |= group;
    }
    return bySpecial ? taken | bySpecial | BY_SPECIAL : taken;
  };

  /** The play of a player of the game. `card-ai.json` has the depths and the weights. */
  const answer = (
    { ply, filled, owners }: Position,
    { depth, guess, random, weights }: PlayerView,
  ): Move => {
    const raw = (weight: number) => Math.round(weight * ONE);
    const tile = raw(weights.tile);
    const ownTurn = raw(weights.ownTurn);
    const inHand = raw(weights.hand);
    const noise = raw(weights.randomness) + 1;
    const powerOf = (card: number) =>
      Math.floor(((cards[card].power ?? 0) * raw(weights.cardPower)) / 200) >>
      12;
    const own: number[] = [];
    for (let card = userEnd; card < knownEnd; card++)
      if (!used[card]) own.push(card);
    const others: number[] = guess?.map((index) => seenStart + index) ?? [];
    if (!guess)
      for (let card = 0; card < userEnd; card++)
        if (!used[card]) others.push(card);
    const powers = new Map(
      [...own, ...others, ...at].map((card) => [
        card,
        card < 0 ? 0 : powerOf(card),
      ]),
    );
    const hasPower = weights.cardPower > 0;
    const gone = new Uint8Array(cards.length);
    /** A guess can have the same card two times. */
    let goneOthers = 0;

    const scoreOf = (cells: number, users: number) => {
      const mine = BITS[cells & ~users];
      let score = tile * (2 * mine - BITS[cells]);
      if (hasPower) {
        for (let cell = 0; cell < CELLS; cell++)
          if ((cells >> cell) & 1) {
            const power = powers.get(at[cell]) ?? 0;
            score += (users >> cell) & 1 ? -power : power;
          }
        for (const card of own)
          if (!gone[card]) score += ((powers.get(card) ?? 0) * inHand) >> 12;
      }
      return noise > 1 ? score + (Math.floor(random() * 32768) % noise) : score;
    };

    /** The last level of `look`, where most of the time goes: only the number of cards counts. */
    const lookLast = (
      level: number,
      isOwn: boolean,
      cells: number,
      users: number,
      changed: number,
    ) => {
      const freeStart = level * CELLS;
      const freeEnd = readNear(level, cells, users, !isOwn, changed);
      const list = isOwn ? own : others;
      const mine = BITS[cells & ~users] + (isOwn ? 1 : 0);
      const start = tile * (2 * mine - BITS[cells] - 1);
      const gain = isOwn ? 2 * tile : -2 * tile;
      const hasLimit = hasBound[level] === 1;
      const bound = bounds[level];
      let isFirst = true;
      let bestOwn = 0;
      let bestOther = 0;
      search: for (let index = 0; index < list.length; index++) {
        const card = list[index];
        if (isOwn ? gone[card] : (goneOthers >> index) & 1) continue;
        for (let free = freeStart; free < freeEnd; free++) {
          const cell = freeCells[free];
          const result =
            (changed >> cell) & 1
              ? takenNear(level * CELLS + cell, cell, card)
              : before[index * CELLS + cell];
          let score = start + gain * BITS[result & FULL];
          if (noise > 1) score += Math.floor(random() * 32768) % noise;
          const weighted =
            isOwn && result & BY_SPECIAL
              ? Math.imul(score, ownTurn) >> 12
              : score;
          if (isFirst || (isOwn ? bestOwn < weighted : score < bestOther)) {
            isFirst = false;
            bestOwn = weighted;
            bestOther = score;
            if (level === 0) chosen = card * CELLS + cell;
          }
          if (hasLimit && (isOwn ? bound < score : weighted < bound))
            break search;
        }
      }
      hasBound[level] = 1;
      bounds[level] = isOwn ? bestOther : bestOwn;
      ownResult = bestOwn;
      otherResult = bestOther;
    };

    const keepBefore = (
      level: number,
      isOwn: boolean,
      cells: number,
      users: number,
    ) => {
      const list = isOwn ? own : others;
      const end = readNear(level, cells, users, !isOwn);
      for (let index = 0; index < list.length; index++)
        for (let free = level * CELLS; free < end; free++) {
          const cell = freeCells[free];
          before[index * CELLS + cell] = takenNear(
            level * CELLS + cell,
            cell,
            list[index],
          );
        }
    };

    const look = (
      level: number,
      left: number,
      isOwn: boolean,
      cells: number,
      users: number,
    ) => {
      let isFirst = true;
      let bestOwn = 0;
      let bestOther = 0;
      const list = isOwn ? own : others;
      const freeStart = level * CELLS;
      const freeEnd = readNear(level, cells, users, !isOwn);
      const isBeforeLast = left === 2 && !hasPower;
      if (isBeforeLast) keepBefore(level + 1, !isOwn, cells, users);
      search: for (let index = 0; index < list.length; index++) {
        const card = list[index];
        if (isOwn ? gone[card] : (goneOthers >> index) & 1) continue;
        for (let free = freeStart; free < freeEnd; free++) {
          const cell = freeCells[free];
          // The player does not see the combos.
          const result = takenNear(level * CELLS + cell, cell, card);
          const taken = result & FULL;
          const after = isOwn
            ? users & ~taken & ~(1 << cell)
            : users | taken | (1 << cell);
          at[cell] = card;
          let mine: number;
          let theirs: number;
          if (left > 1) {
            if (isOwn) gone[card] = 1;
            else goneOthers |= 1 << index;
            if (isBeforeLast) {
              let changed = AROUND[cell];
              for (let rest = taken; rest; rest &= rest - 1)
                changed |= AROUND[31 - Math.clz32(rest & -rest)];
              lookLast(level + 1, !isOwn, cells | (1 << cell), after, changed);
            } else
              look(level + 1, left - 1, !isOwn, cells | (1 << cell), after);
            if (isOwn) gone[card] = 0;
            else goneOthers &= ~(1 << index);
            mine = ownResult;
            theirs = otherResult;
          } else mine = theirs = scoreOf(cells | (1 << cell), after);
          at[cell] = -1;
          if (isOwn && result & BY_SPECIAL)
            mine = Math.imul(mine, ownTurn) >> 12;
          if (isFirst || (isOwn ? bestOwn < mine : theirs < bestOther)) {
            isFirst = false;
            bestOwn = mine;
            bestOther = theirs;
            if (level === 0) chosen = card * CELLS + cell;
          }
          if (
            hasBound[level] &&
            (isOwn ? bounds[level] < theirs : mine < bounds[level])
          )
            break search;
        }
      }
      hasBound[level] = 1;
      bounds[level] = isOwn ? bestOther : bestOwn;
      ownResult = bestOwn;
      otherResult = bestOther;
    };
    hasBound.fill(0);
    const free = CELLS - ply;
    const levels = Math.max(1, Math.min(depth, free));
    if (levels === 1 && !hasPower) lookLast(0, true, filled, owners, FULL);
    else look(0, levels, true, filled, owners);
    return {
      card: Math.floor(chosen / CELLS) - userEnd,
      cell: chosen % CELLS,
    };
  };

  /** Runs something after a play, and then takes the card back. */
  const after = <T>(
    { card, cell }: Move,
    position: Position,
    run: (next: Position) => T,
  ): T => {
    const isUser = isUserTurn(position.ply);
    const index = isUser ? card : userEnd + card;
    const move = index * CELLS + cell;
    at[cell] = index;
    used[index] = 1;
    const result = run({
      ply: position.ply + 1,
      filled: position.filled | (1 << cell),
      owners: ownersAfter(cell, position.owners, isUser),
      unknown: index >= knownEnd ? position.unknown - 1 : position.unknown,
      low: position.low ^ placeKeys[2 * move],
      high: position.high ^ placeKeys[2 * move + 1],
    });
    used[index] = 0;
    at[cell] = -1;
    return result;
  };

  const start: Position = {
    ply: firstPly,
    filled: startFilled,
    owners: startOwners,
    unknown: match.unknown,
    low: 0,
    high: 0,
  };

  return {
    start,
    after,
    isUserTurn: ({ ply }: Position) => isUserTurn(ply),
    isWin: ({ ply, filled, owners, unknown, low, high }: Position) =>
      wins(ply, filled, owners, unknown, low, high),
    couldWin: ({ ply, filled, owners, unknown, low, high }: Position) =>
      couldWin(ply, filled, owners, unknown, low, high),
    /** After this number of positions, the search throws `SearchLimit`. */
    setLimit: (count: number) => {
      limit = nodes + count;
    },
    /** The plays of a position, the best ones first. */
    movesAt: ({ ply, filled, owners, unknown }: Position): Move[] => {
      const isUser = isUserTurn(ply);
      const count = listMoves(ply, filled, owners, unknown);
      return Array.from(lists[ply].moves.subarray(0, count), (move) => ({
        card: Math.floor(move / CELLS) - (isUser ? 0 : userEnd),
        cell: move % CELLS,
      }));
    },
    answer,
    isWonBy: ({ owners }: Position) => isWon(owners),
    nodes: () => nodes,
  };
};
export type Engine = ReturnType<typeof createEngine>;

export interface Position {
  ply: number;
  filled: number;
  owners: number;
  unknown: number;
  low: number;
  high: number;
}
