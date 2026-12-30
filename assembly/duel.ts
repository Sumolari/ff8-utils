// Complete matches against a player of the game, in WebAssembly (AssemblyScript). The reference is
// src/test/reference-game.ts: both give the same plays, and a test compares them.
//
// - The four values of a card are the bytes of a number: top, bottom, left, right. The other side of
//   the lane `n` is the lane `n ^ 1`.
// - In the masks of lanes, the bit 7 of each byte is the answer for that lane. In the masks of cells,
//   the bit `n` is the cell `n`.
// - The numbers of the preferences are integers with 12 bits for the fraction, as in the game.
const L: u32 = 0x01010101;
const H: u32 = 0x80808080;

export const CONFIG = memory.data(32 * 4, 16);
export const PERCENT = memory.data(8, 8);
export const VALUES = memory.data(128 * 4, 16);
export const CHANGES = memory.data(128 * 9, 16);
export const POWERS = memory.data(8 * 128 * 4, 16);
export const WEIGHTS = memory.data(8 * 8 * 4, 16);
export const DEPTHS = memory.data(8 * 9, 16);
export const PROFILES = memory.data(32 * 4, 16);
export const OWN_HAND = memory.data(8, 8);
export const HAND = memory.data(8, 8);
export const HIDDEN = memory.data(8, 8);
export const BOARD = memory.data(16, 16);
export const LEVEL_SIZES = memory.data(16, 16);
export const LEVEL_CARDS = memory.data(16 * 16, 16);
/** New choices for the other workers: 4 numbers of 32 bits each one. */
const MOST_NEW: i32 = 8192;
export const NEW_CHOICES = memory.data(8192 * 16, 16);
export const NEW_COUNT = memory.data(4, 4);

/** The known plays of the user: a key of 64 bits and the play. */
const TABLE_BITS: i32 = 20;
const TABLE = memory.data((1 << 20) * 16, 16);
let tableUsed: i32 = 0;

// NEXT: for each cell and lane (top, bottom, left, right), the next cell or 255.
// prettier-ignore
const NEXT = memory.data<u8>([
  255, 3, 255, 1,  255, 4, 0, 2,  255, 5, 1, 255,
  0, 6, 255, 4,  1, 7, 3, 5,  2, 8, 4, 255,
  3, 255, 255, 7,  4, 255, 6, 8,  5, 255, 7, 255,
]);
const EDGE = memory.data(9 * 4, 16);

// The lanes of each cell for each level: values, strengths, present cards and cards of the user.
const LEVEL: i32 = 160;
const CONTEXT = memory.data(160 * 12, 16);
const V_AT: i32 = 0;
const S_AT: i32 = 36;
const P_AT: i32 = 72;
const U_AT: i32 = 108;

const AT = memory.data(16, 16);
let seed: u32 = 0;

@inline function cfg(i: i32): i32 { return load<i32>(CONFIG + (<usize>i << 2)); }
@inline function next(): u32 { seed = seed * 1664525 + 1013904223; return seed; }
@inline function pick(n: i32): i32 { return <i32>((<u64>next() * <u64>n) >> 32); }
@inline function valueOf(id: i32): u32 { return load<u32>(VALUES + (<usize>id << 2)); }
@inline function changeOf(id: i32, cell: i32): i32 { return load<i8>(CHANGES + <usize>(id * 9 + cell)); }
@inline function zero(x: u32): u32 { return (H - x) & H; }

let hasSame: bool = false;
let hasPlus: bool = false;
let hasWall: bool = false;
let hasSpecial: bool = false;
let hasElements: bool = false;
let isUserFirst: bool = false;

let neededScore: i32 = 6;
let hasKept: bool = false;
let rivalCard: i32 = -1;
/** The place in `required` of the card of the rival that the user wants and that is not on the board. */
const NOT_PLAYED: i32 = 1 << 9;

export function setup(): void {
  neededScore = cfg(16);
  hasKept = cfg(17) != 0;
  rivalCard = cfg(18);
  hasSame = cfg(0) != 0;
  hasPlus = cfg(1) != 0;
  hasWall = cfg(2) != 0;
  hasSpecial = hasSame || hasPlus;
  isUserFirst = cfg(3) != 0;
  hasElements = false;
  for (let i = 0; i < 990; i++) if (load<i8>(CHANGES + i)) hasElements = true;
  for (let cell = 0; cell < 9; cell++) {
    let edge: u32 = 0;
    for (let lane = 0; lane < 4; lane++)
      if (load<u8>(NEXT + cell * 4 + lane) == 255) edge |= (<u32>0x80) << (lane * 8);
    store<u32>(EDGE + cell * 4, edge);
  }
  prepareTables();
  memory.fill(TABLE, 0, (1 << TABLE_BITS) * 16);
  tableUsed = 0;
  store<i32>(NEW_COUNT, 0);
}

/** Puts a card in a context. */
@inline function put(ctx: usize, cell: i32, id: i32, isUser: bool): void {
  const value = valueOf(id);
  const change = changeOf(id, cell);
  for (let lane = 0; lane < 4; lane++) {
    const d = load<u8>(NEXT + <usize>(cell * 4 + lane));
    if (d == 255) continue;
    const to: u32 = <u32>(lane ^ 1) << 3;
    const own: u32 = (value >> (<u32>lane << 3)) & 255;
    const place = ctx + (<usize>d << 2);
    const keep: u32 = ~((<u32>255) << to);
    store<u32>(place + V_AT, (load<u32>(place + V_AT) & keep) | (own << to));
    store<u32>(place + S_AT, (load<u32>(place + S_AT) & keep) | (<u32>(<i32>own + change + 2) << to));
    store<u32>(place + P_AT, load<u32>(place + P_AT) | ((<u32>0x80) << to));
    if (isUser) store<u32>(place + U_AT, load<u32>(place + U_AT) | ((<u32>0x80) << to));
  }
}
/** Changes the owner of the cards of a mask. */
@inline function flip(ctx: usize, mask: i32): void {
  while (mask) {
    const cell = ctz(mask);
    mask &= mask - 1;
    for (let lane = 0; lane < 4; lane++) {
      const d = load<u8>(NEXT + <usize>(cell * 4 + lane));
      if (d == 255) continue;
      const place = ctx + (<usize>d << 2) + U_AT;
      store<u32>(place, load<u32>(place) ^ ((<u32>0x80) << (<u32>(lane ^ 1) << 3)));
    }
  }
}
function emptyContext(ctx: usize): void {
  for (let cell = 0; cell < 9; cell++) {
    const place = ctx + (<usize>cell << 2);
    store<u32>(place + V_AT, 0x50403020);
    store<u32>(place + S_AT, 0);
    store<u32>(place + P_AT, 0);
    store<u32>(place + U_AT, 0);
  }
}
@inline function copyContext(to: usize, from: usize): void {
  v128.store(to, v128.load(from));
  v128.store(to, v128.load(from, 16), 16);
  v128.store(to, v128.load(from, 32), 32);
  v128.store(to, v128.load(from, 48), 48);
  v128.store(to, v128.load(from, 64), 64);
  v128.store(to, v128.load(from, 80), 80);
  v128.store(to, v128.load(from, 96), 96);
  v128.store(to, v128.load(from, 112), 112);
  v128.store(to, v128.load(from, 128), 128);
}
/** Makes the context of a complete position. */
function makeContext(ctx: usize, cells: i32, users: i32): void {
  emptyContext(ctx);
  for (let rest = cells; rest; rest &= rest - 1) {
    const cell = ctz(rest);
    put(ctx, cell, load<u8>(AT + cell), ((users >> cell) & 1) != 0);
  }
}

function plusGroup(sums: u32): u32 {
  let most = 1;
  let group: u32 = 0;
  for (let i = 1; i < 4; i++) {
    const sum = (sums >> (i << 3)) & 255;
    let count = 1;
    let mask: u32 = (<u32>0x80) << (i << 3);
    for (let j = 0; j < i; j++)
      if (((sums >> (j << 3)) & 255) == sum) {
        count++;
        mask |= (<u32>0x80) << (j << 3);
      }
    if (count > most) { most = count; group = mask; }
  }
  return group;
}

let special: u32 = 0;
/** The lanes that a card captures in a cell. `rivals` has the lanes with cards of the other side. */
@inline function taken(place: usize, cell: i32, own: u32, change: i32, rivals: u32): u32 {
  let result = ((own + <u32>(change + 2) * L) | H) - load<u32>(place + S_AT) - L & rivals;
  if (hasSpecial) {
    const value = load<u32>(place + V_AT);
    let by: u32 = 0;
    if (hasSame) {
      let equal = popcnt(zero(own ^ value) & load<u32>(place + P_AT));
      if (hasWall) equal += popcnt(zero(own ^ (10 * L)) & load<u32>(EDGE + (<usize>cell << 2)));
      if (equal > 1) by = ((own | H) - value) & rivals;
    }
    if (hasPlus) {
      const sums = own + value;
      if (zero(sums ^ rotl(sums, 8)) | zero(sums ^ rotl(sums, 16))) by |= plusGroup(sums) & rivals;
    }
    special = by;
    result |= by;
  }
  return result;
}
@inline function cellsOf(cell: i32, lanes: u32): i32 {
  let mask = 0;
  while (lanes) {
    const lane = ctz(lanes) >> 3;
    lanes &= lanes - 1;
    mask |= 1 << load<u8>(NEXT + <usize>(cell * 4 + lane));
  }
  return mask;
}

// ---- The search of the player ----
const OWN = memory.data(8, 8);
const OTHERS = memory.data(8, 8);
let ownCount: i32 = 0;
let othersCount: i32 = 0;
let goneOwn: i32 = 0;
let goneOthers: i32 = 0;
const BOUNDS = memory.data(12 * 4, 16);
let hasBound: i32 = 0;
let ownResult: i32 = 0;
let otherResult: i32 = 0;
let chosen: i32 = 0;
let tile: i32 = 0;
let ownTurn: i32 = 0;
let inHand: i32 = 0;
let noise: i32 = 1;
let hasPower: bool = false;
let powers: usize = 0;

@inline function powerOf(id: i32): i32 { return load<i32>(powers + (<usize>id << 2)); }

function lookLast(level: i32, isOwn: bool, cells: i32, users: i32): void {
  const list = isOwn ? OWN : OTHERS;
  const size = isOwn ? ownCount : othersCount;
  const gone = isOwn ? goneOwn : goneOthers;
  const ctx = CONTEXT + <usize>(level * LEVEL);
  const count = popcnt(cells) + 1;
  const mine = popcnt(cells & ~users) + (isOwn ? 1 : 0);
  let base = tile * (2 * mine - count);
  const gain = isOwn ? 2 * tile : -2 * tile;
  if (hasPower) {
    for (let rest = cells; rest; rest &= rest - 1) {
      const cell = ctz(rest);
      const power = powerOf(load<u8>(AT + cell));
      base += (users >> cell) & 1 ? -power : power;
    }
    for (let i = 0; i < ownCount; i++)
      if (!((goneOwn >> i) & 1)) base += (powerOf(load<u8>(OWN + i)) * inHand) >> 12;
  }
  const hasLimit = ((hasBound >> level) & 1) != 0;
  const bound = load<i32>(BOUNDS + (<usize>level << 2));
  let isFirst = true;
  let bestOwn = 0;
  let bestOther = 0;
  const free = ~cells & 511;
  for (let index = 0; index < size; index++) {
    if ((gone >> index) & 1) continue;
    const id = load<u8>(list + index);
    const own = valueOf(id);
    let isOver = false;
    for (let rest = free; rest; rest &= rest - 1) {
      const cell = ctz(rest);
      const place = ctx + (<usize>cell << 2);
      const user = load<u32>(place + U_AT);
      const rivals = isOwn ? user : load<u32>(place + P_AT) & ~user;
      let score = base;
      special = 0;
      if (rivals) {
        const lanes = taken(place, cell, own, changeOf(id, cell), rivals);
        score += gain * popcnt(lanes);
        if (hasPower) {
          for (let l = lanes; l; l &= l - 1) {
            const power = 2 * powerOf(load<u8>(AT + load<u8>(NEXT + <usize>(cell * 4 + (ctz(l) >> 3)))));
            score += isOwn ? power : -power;
          }
        }
      }
      if (hasPower) score += isOwn ? powerOf(id) : -powerOf(id);
      if (noise > 1) score += <i32>((next() >> 17) % <u32>noise);
      const weighted = isOwn && special ? (score * ownTurn) >> 12 : score;
      if (isFirst || (isOwn ? bestOwn < weighted : score < bestOther)) {
        isFirst = false;
        bestOwn = weighted;
        bestOther = score;
        if (level == 0) chosen = index * 9 + cell;
      }
      if (hasLimit && (isOwn ? bound < score : weighted < bound)) { isOver = true; break; }
    }
    if (isOver) break;
  }
  hasBound |= 1 << level;
  store<i32>(BOUNDS + (<usize>level << 2), isOwn ? bestOther : bestOwn);
  ownResult = bestOwn;
  otherResult = bestOther;
}

// The random numbers 1 to 8 after a seed: seed * STEP_A + STEP_C.
const STEP_A = memory.data<i32>([1664525, 389569705, -1354167659, 158984081, -1432516515, -1083573575, 1851289957, -360120287], 16);
const STEP_C = memory.data<i32>([1013904223, 1196435762, -775096599, -1426500812, 1649599747, -1624324474, 1476291629, -1546035288], 16);
const DENSE = memory.data(32 * 6, 16);
const D_VALUE: usize = 0;
const D_STRENGTH: usize = 32;
const D_RIVALS: usize = 64;
const D_PRESENT: usize = 96;
const D_EDGE: usize = 128;
const D_CHANGE: usize = 160;
const SCORES = memory.data(32, 16);
const KEYS = memory.data(32, 16);
const CELL_AT = memory.data(16, 16);
let lastSpecial: v128 = i32x4.splat(0);

/** The remainder of numbers under 32768 divided by `noise`, which is always 1 or 4097. */
@inline function remainder(x: v128): v128 {
  const rest = i32x4.sub(v128.and(x, i32x4.splat(4095)), i32x4.shr_u(x, 12));
  return i32x4.add(rest, v128.and(i32x4.shr_s(rest, 31), i32x4.splat(4097)));
}
@inline function countBytes(x: v128): v128 {
  return i32x4.shr_u(i32x4.mul(v128.and(x, i8x16.splat(1)), i32x4.splat(0x01010101)), 24);
}
/** The number of captures of a card in 4 cells. */
@inline function captures4(at: usize, own: v128): v128 {
  const rivals = v128.load(DENSE + at, D_RIVALS);
  const value = v128.load(DENSE + at, D_VALUE);
  let result = i8x16.gt_u(i8x16.add(own, v128.load(DENSE + at, D_CHANGE)), v128.load(DENSE + at, D_STRENGTH));
  let by = i32x4.splat(0);
  if (hasSame) {
    let equal = countBytes(v128.and(i8x16.eq(own, value), v128.load(DENSE + at, D_PRESENT)));
    if (hasWall) equal = i32x4.add(equal, countBytes(v128.and(i8x16.eq(own, i8x16.splat(10)), v128.load(DENSE + at, D_EDGE))));
    by = v128.and(i32x4.gt_s(equal, i32x4.splat(1)), i8x16.ge_u(own, value));
  }
  if (hasPlus) {
    const sums = i8x16.add(own, value);
    const one = i8x16.eq(sums, v128.shuffle<i8>(sums, sums, 1, 2, 3, 0, 5, 6, 7, 4, 9, 10, 11, 8, 13, 14, 15, 12));
    const two = i8x16.eq(sums, v128.shuffle<i8>(sums, sums, 2, 3, 0, 1, 6, 7, 4, 5, 10, 11, 8, 9, 14, 15, 12, 13));
    const some = v128.or(one, two);
    if (v128.any_true(some)) {
      let group = v128.or(some, v128.shuffle<i8>(one, one, 3, 0, 1, 2, 7, 4, 5, 6, 11, 8, 9, 10, 15, 12, 13, 14));
      // Two pairs in the same cell: only the first one counts.
      const full = i32x4.eq(group, i32x4.splat(-1));
      if (v128.any_true(full)) {
        v128.store(PLUS, sums);
        v128.store(PLUS, group, 16);
        for (let i = 0; i < 4; i++)
          if (load<i32>(PLUS + (<usize>i << 2), 16) == -1) store<u32>(PLUS + (<usize>i << 2), (plusGroup(load<u32>(PLUS + (<usize>i << 2))) >> 7) * 255, 16);
        group = v128.load(PLUS, 16);
      }
      by = v128.or(by, group);
    }
  }
  by = v128.and(by, rivals);
  lastSpecial = i32x4.ne(by, i32x4.splat(0));
  return countBytes(v128.or(v128.and(result, rivals), by));
}
const PLUS = memory.data(32, 16);

/** The same as `lookLast` when the cards have no power, for 4 cells at the same time. */
function lookWide(level: i32, isOwn: bool, cells: i32, users: i32): void {
  const list = isOwn ? OWN : OTHERS;
  const size = isOwn ? ownCount : othersCount;
  const gone = isOwn ? goneOwn : goneOthers;
  const ctx = CONTEXT + <usize>(level * LEVEL);
  const mine = popcnt(cells & ~users) + (isOwn ? 1 : 0);
  const base = i32x4.splat(tile * (2 * mine - popcnt(cells) - 1));
  const gain = i32x4.splat(isOwn ? 2 * tile : -2 * tile);
  const hasLimit = ((hasBound >> level) & 1) != 0;
  const bound = load<i32>(BOUNDS + (<usize>level << 2));
  const limit = i32x4.splat(bound);
  let count = 0;
  for (let rest = ~cells & 511; rest; rest &= rest - 1) {
    const cell = ctz(rest);
    const place = ctx + (<usize>cell << 2);
    const to = DENSE + (<usize>count << 2);
    const user = load<u32>(place + U_AT);
    const present = load<u32>(place + P_AT);
    store<u32>(to, load<u32>(place + V_AT), D_VALUE);
    store<u32>(to, load<u32>(place + S_AT), D_STRENGTH);
    store<u32>(to, ((isOwn ? user : present & ~user) >> 7) * 255, D_RIVALS);
    if (hasSame) {
      store<u32>(to, (present >> 7) * 255, D_PRESENT);
      store<u32>(to, (load<u32>(EDGE + (<usize>cell << 2)) >> 7) * 255, D_EDGE);
    }
    store<u8>(CELL_AT + count, <u8>cell);
    count++;
  }
  if (!hasElements) {
    v128.store(DENSE, i8x16.splat(2), D_CHANGE);
    v128.store(DENSE, i8x16.splat(2), D_CHANGE + 16);
  }
  let isFirst = true;
  let bestOwn = 0;
  let bestOther = 0;
  const all = (1 << count) - 1;
  const sign = i32x4.splat(isOwn ? 0 : -1);
  const minus = i32x4.splat(i32.MIN_VALUE);
  for (let index = 0; index < size; index++) {
    if ((gone >> index) & 1) continue;
    const id = load<u8>(list + index);
    const own = i32x4.splat(valueOf(id));
    if (hasElements)
      for (let i = 0; i < count; i++)
        store<u32>(DENSE + (<usize>i << 2), <u32>(changeOf(id, load<u8>(CELL_AT + i)) + 2) * L, D_CHANGE);
    let stop = 0;
    for (let half: i32 = 0; half < count; half += 4) {
      const at = <usize>half << 2;
      let score = i32x4.add(base, i32x4.mul(gain, captures4(at, own)));
      if (noise > 1) {
        const random = i32x4.shr_u(i32x4.add(i32x4.mul(i32x4.splat(seed), v128.load(STEP_A + at)), v128.load(STEP_C + at)), 17);
        score = i32x4.add(score, remainder(random));
      }
      const weighted = isOwn
        ? v128.bitselect(i32x4.shr_s(i32x4.mul(score, i32x4.splat(ownTurn)), 12), score, lastSpecial)
        : score;
      let valid = all >> half & 15;
      if (hasLimit) {
        const over = i32x4.bitmask(isOwn ? i32x4.gt_s(score, limit) : i32x4.lt_s(weighted, limit)) & valid;
        if (over) {
          stop = half + ctz(over) + 1;
          valid &= (2 << ctz(over)) - 1;
        }
      }
      // The user wants the smallest score, so its sign changes.
      let key = v128.xor(isOwn ? weighted : score, sign);
      key = v128.bitselect(key, minus, i32x4.gt_s(i32x4.splat(valid + 1), v128.load(BIT_AT)));
      const pair = i32x4.max_s(key, v128.shuffle<i32>(key, key, 2, 3, 0, 1));
      const top = i32x4.max_s(pair, v128.shuffle<i32>(pair, pair, 1, 0, 3, 2));
      const most = i32x4.extract_lane(top, 0);
      const current = isOwn ? bestOwn : ~bestOther;
      if (isFirst || most > current) {
        const place = ctz(i32x4.bitmask(i32x4.eq(key, top)) & valid);
        v128.store(SCORES, score);
        v128.store(KEYS, weighted);
        bestOther = load<i32>(SCORES + (<usize>place << 2));
        bestOwn = load<i32>(KEYS + (<usize>place << 2));
        isFirst = false;
        if (level == 0) chosen = index * 9 + load<u8>(CELL_AT + half + place);
      }
      if (stop) break;
    }
    if (noise > 1) {
      const used = <usize>((stop ? stop : count) - 1) << 2;
      seed = seed * load<u32>(STEP_A + used) + load<u32>(STEP_C + used);
    }
    if (stop) break;
  }
  hasBound |= 1 << level;
  store<i32>(BOUNDS + (<usize>level << 2), isOwn ? bestOther : bestOwn);
  ownResult = bestOwn;
  otherResult = bestOther;
}
// For each set of free cells and each cell: which bytes of the next cells change, and with which side.
const NEAR_MASK = memory.data(512 * 9 * 32, 16);
const NEAR_SIDE = memory.data(512 * 9 * 32, 16);
// The random steps when one of the lanes is not free.
const GAP_A = memory.data(9 * 32, 16);
const GAP_C = memory.data(9 * 32, 16);
function prepareTables(): void {
  for (let free = 0; free < 512; free++)
    for (let cell = 0; cell < 9; cell++) {
      const at = <usize>((free * 9 + cell) << 5);
      memory.fill(NEAR_MASK + at, 0, 32);
      memory.fill(NEAR_SIDE + at, 255, 32);
      for (let lane = 0; lane < 4; lane++) {
        const d = load<u8>(NEXT + <usize>(cell * 4 + lane));
        if (d == 255 || !((free >> d) & 1)) continue;
        const place = popcnt(free & ((1 << d) - 1));
        if (place > 7) continue;
        store<u8>(NEAR_MASK + at + place * 4 + (lane ^ 1), 255);
        store<u8>(NEAR_SIDE + at + place * 4 + (lane ^ 1), <u8>lane);
      }
    }
  for (let gap = 0; gap < 9; gap++)
    for (let lane = 0; lane < 8; lane++) {
      const from = <usize>max(0, lane > gap ? lane - 1 : lane) << 2;
      const to = <usize>((gap << 5) + (lane << 2));
      store<u32>(GAP_A + to, load<u32>(STEP_A + from));
      store<u32>(GAP_C + to, load<u32>(STEP_C + from));
    }
}
const BASE = memory.data(32 * 6, 16);
const D_USERS: usize = 128;

/** The last two levels of `look` together, when the cards have no power and there are at most 8 free cells. */
function lookTwo(level: i32, isOwn: bool, cells: i32, users: i32): void {
  const list = isOwn ? OWN : OTHERS;
  const size = isOwn ? ownCount : othersCount;
  const ctx = CONTEXT + <usize>(level * LEVEL);
  let isFirst = true;
  let bestOwn = 0;
  let bestOther = 0;
  const free = ~cells & 511;
  let count = 0;
  for (let rest = free; rest; rest &= rest - 1) {
    const cell = ctz(rest);
    const place = ctx + (<usize>cell << 2);
    const to = BASE + (<usize>count << 2);
    store<u32>(to, load<u32>(place + V_AT), D_VALUE);
    store<u32>(to, load<u32>(place + S_AT), D_STRENGTH);
    store<u32>(to, (load<u32>(place + P_AT) >> 7) * 255, D_PRESENT);
    store<u32>(to, (load<u32>(place + U_AT) >> 7) * 255, D_USERS);
    store<u32>(DENSE + (<usize>count << 2), (load<u32>(EDGE + (<usize>cell << 2)) >> 7) * 255, D_EDGE);
    store<u8>(CELL_AT + count, <u8>cell);
    count++;
  }
  const all = (1 << count) - 1;
  const halves = count > 4 ? 32 : 16;
  const baseMine = popcnt(cells & ~users);
  const cellCount = popcnt(cells);
  for (let index = 0; index < size; index++) {
    if (((isOwn ? goneOwn : goneOthers) >> index) & 1) continue;
    const id = load<u8>(list + index);
    const own = valueOf(id);
    const wide = i32x4.splat(own);
    let isOver = false;
    for (let gap = 0; gap < count; gap++) {
      const cell = load<u8>(CELL_AT + gap);
      const place = ctx + (<usize>cell << 2);
      const user = load<u32>(place + U_AT);
      const rivals = isOwn ? user : load<u32>(place + P_AT) & ~user;
      const change = changeOf(id, cell);
      let mask = 0;
      let flips = 0;
      let bySpecial = false;
      if (rivals) {
        special = 0;
        const lanes = taken(place, cell, own, change, rivals);
        flips = popcnt(lanes);
        mask = cellsOf(cell, lanes);
        bySpecial = special != 0;
      }
      const near = <usize>((free * 9 + cell) << 5);
      const strong = i8x16.add(wide, i8x16.splat(<i8>(change + 2)));
      for (let half: usize = 0; half < <usize>halves; half += 16) {
        const changed = v128.load(NEAR_MASK + near + half);
        const side = v128.load(NEAR_SIDE + near + half);
        v128.store(DENSE + half, v128.bitselect(i8x16.swizzle(wide, side), v128.load(BASE + half, D_VALUE), changed), D_VALUE);
        v128.store(DENSE + half, v128.bitselect(i8x16.swizzle(strong, side), v128.load(BASE + half, D_STRENGTH), changed), D_STRENGTH);
        const present = v128.or(v128.load(BASE + half, D_PRESENT), changed);
        v128.store(DENSE + half, present, D_PRESENT);
        let mine = v128.load(BASE + half, D_USERS);
        for (let m = mask; m; m &= m - 1)
          mine = v128.xor(mine, v128.load(NEAR_MASK + <usize>((free * 9 + ctz(m)) << 5) + half));
        // The next level is of the other side.
        if (isOwn) mine = v128.andnot(present, v128.andnot(mine, changed));
        else mine = v128.or(mine, changed);
        v128.store(DENSE + half, mine, D_RIVALS);
      }
      if (isOwn) goneOwn |= 1 << index; else goneOthers |= 1 << index;
      const rivalCards = baseMine + (isOwn ? 1 + flips : -flips);
      lookGap(level + 1, !isOwn, cellCount + 1, rivalCards, all, gap, count);
      if (isOwn) goneOwn &= ~(1 << index); else goneOthers &= ~(1 << index);
      let mine = ownResult;
      const theirs = otherResult;
      if (isOwn && bySpecial) mine = (mine * ownTurn) >> 12;
      if (isFirst || (isOwn ? bestOwn < mine : theirs < bestOther)) {
        isFirst = false;
        bestOwn = mine;
        bestOther = theirs;
        if (level == 0) chosen = index * 9 + cell;
      }
      if ((hasBound >> level) & 1) {
        const bound = load<i32>(BOUNDS + (<usize>level << 2));
        if (isOwn ? bound < theirs : mine < bound) { isOver = true; break; }
      }
    }
    if (isOver) break;
  }
  hasBound |= 1 << level;
  store<i32>(BOUNDS + (<usize>level << 2), isOwn ? bestOther : bestOwn);
  ownResult = bestOwn;
  otherResult = bestOther;
}
function lookGap(level: i32, isOwn: bool, cellCount: i32, rivalCards: i32, all: i32, gap: i32, count: i32): void {
  const list = isOwn ? OWN : OTHERS;
  const size = isOwn ? ownCount : othersCount;
  const gone = isOwn ? goneOwn : goneOthers;
  const base = i32x4.splat(tile * (2 * (rivalCards + (isOwn ? 1 : 0)) - cellCount - 1));
  const gain = i32x4.splat(isOwn ? 2 * tile : -2 * tile);
  const hasLimit = ((hasBound >> level) & 1) != 0;
  const limit = i32x4.splat(load<i32>(BOUNDS + (<usize>level << 2)));
  const steps = <usize>gap << 5;
  if (!hasElements) {
    v128.store(DENSE, i8x16.splat(2), D_CHANGE);
    v128.store(DENSE, i8x16.splat(2), D_CHANGE + 16);
  }
  const open = all & ~(1 << gap);
  const lanes = i32x4.splat(open);
  const isClosed0 = i32x4.eq(v128.and(lanes, v128.load(BIT_AT)), i32x4.splat(0));
  const isClosed1 = i32x4.eq(v128.and(lanes, v128.load(BIT_AT, 16)), i32x4.splat(0));
  let isFirst = true;
  let bestOwn = 0;
  let bestOther = 0;
  const sign = i32x4.splat(isOwn ? 0 : -1);
  const minus = i32x4.splat(i32.MIN_VALUE);
  for (let index = 0; index < size; index++) {
    if ((gone >> index) & 1) continue;
    const id = load<u8>(list + index);
    const own = i32x4.splat(valueOf(id));
    if (hasElements)
      for (let i = 0; i < count; i++)
        store<u32>(DENSE + (<usize>i << 2), <u32>(changeOf(id, load<u8>(CELL_AT + i)) + 2) * L, D_CHANGE);
    let stop = -1;
    for (let half: i32 = 0; half < count; half += 4) {
      let valid = (open >> half) & 15;
      if (!valid) continue;
      const at = <usize>half << 2;
      let score = i32x4.add(base, i32x4.mul(gain, captures4(at, own)));
      if (noise > 1) {
        const random = i32x4.shr_u(i32x4.add(i32x4.mul(i32x4.splat(seed), v128.load(GAP_A + steps + at)), v128.load(GAP_C + steps + at)), 17);
        score = i32x4.add(score, remainder(random));
      }
      const weighted = isOwn
        ? v128.bitselect(i32x4.shr_s(i32x4.mul(score, i32x4.splat(ownTurn)), 12), score, lastSpecial)
        : score;
      let closed = half ? isClosed1 : isClosed0;
      if (hasLimit) {
        const over = i32x4.bitmask(isOwn ? i32x4.gt_s(score, limit) : i32x4.lt_s(weighted, limit)) & valid;
        if (over) {
          const last = ctz(over);
          stop = half + last;
          valid &= (2 << last) - 1;
          closed = i32x4.eq(v128.and(i32x4.splat(valid), v128.load(BIT_AT)), i32x4.splat(0));
        }
      }
      const key = v128.bitselect(minus, v128.xor(isOwn ? weighted : score, sign), closed);
      const pair = i32x4.max_s(key, v128.shuffle<i32>(key, key, 2, 3, 0, 1));
      const top = i32x4.max_s(pair, v128.shuffle<i32>(pair, pair, 1, 0, 3, 2));
      const most = i32x4.extract_lane(top, 0);
      if (isFirst || most > (isOwn ? bestOwn : ~bestOther)) {
        const place = ctz(i32x4.bitmask(i32x4.eq(key, top)) & valid);
        v128.store(SCORES, score);
        v128.store(KEYS, weighted);
        bestOther = load<i32>(SCORES + (<usize>place << 2));
        bestOwn = load<i32>(KEYS + (<usize>place << 2));
        isFirst = false;
      }
      if (stop >= 0) break;
    }
    if (noise > 1) {
      const used = <usize>(stop >= 0 ? stop : gap == count - 1 ? count - 2 : count - 1) << 2;
      seed = seed * load<u32>(GAP_A + steps + used) + load<u32>(GAP_C + steps + used);
    }
    if (stop >= 0) break;
  }
  hasBound |= 1 << level;
  store<i32>(BOUNDS + (<usize>level << 2), isOwn ? bestOther : bestOwn);
  ownResult = bestOwn;
  otherResult = bestOther;
}

/** `valid` always has its first bits set, so a comparison with 1, 2, 4 and 8 gives its lanes. */
const BIT_AT = memory.data<i32>([1, 2, 4, 8, 16, 32, 64, 128], 16);

function look(level: i32, left: i32, isOwn: bool, cells: i32, users: i32): void {
  if (left == 1) {
    // The wide version has space for 8 free cells.
    if (hasPower || cells == 0) lookLast(level, isOwn, cells, users);
    else lookWide(level, isOwn, cells, users);
    return;
  }
  if (left == 2 && !hasPower && cells != 0) { lookTwo(level, isOwn, cells, users); return; }
  const list = isOwn ? OWN : OTHERS;
  const size = isOwn ? ownCount : othersCount;
  const ctx = CONTEXT + <usize>(level * LEVEL);
  const child = ctx + LEVEL;
  let isFirst = true;
  let bestOwn = 0;
  let bestOther = 0;
  const free = ~cells & 511;
  for (let index = 0; index < size; index++) {
    if (((isOwn ? goneOwn : goneOthers) >> index) & 1) continue;
    const id = load<u8>(list + index);
    const own = valueOf(id);
    let isOver = false;
    for (let rest = free; rest; rest &= rest - 1) {
      const cell = ctz(rest);
      const place = ctx + (<usize>cell << 2);
      const user = load<u32>(place + U_AT);
      const rivals = isOwn ? user : load<u32>(place + P_AT) & ~user;
      let mask = 0;
      let bySpecial = false;
      if (rivals) {
        special = 0;
        mask = cellsOf(cell, taken(place, cell, own, changeOf(id, cell), rivals));
        bySpecial = special != 0;
      }
      const after = isOwn ? users & ~mask : users | mask | (1 << cell);
      copyContext(child, ctx);
      put(child, cell, id, !isOwn);
      flip(child, mask);
      store<u8>(AT + cell, <u8>id);
      if (isOwn) goneOwn |= 1 << index; else goneOthers |= 1 << index;
      look(level + 1, left - 1, !isOwn, cells | (1 << cell), after);
      if (isOwn) goneOwn &= ~(1 << index); else goneOthers &= ~(1 << index);
      let mine = ownResult;
      const theirs = otherResult;
      if (isOwn && bySpecial) mine = (mine * ownTurn) >> 12;
      if (isFirst || (isOwn ? bestOwn < mine : theirs < bestOther)) {
        isFirst = false;
        bestOwn = mine;
        bestOther = theirs;
        if (level == 0) chosen = index * 9 + cell;
      }
      if ((hasBound >> level) & 1) {
        const bound = load<i32>(BOUNDS + (<usize>level << 2));
        if (isOwn ? bound < theirs : mine < bound) { isOver = true; break; }
      }
    }
    if (isOver) break;
  }
  hasBound |= 1 << level;
  store<i32>(BOUNDS + (<usize>level << 2), isOwn ? bestOther : bestOwn);
  ownResult = bestOwn;
  otherResult = bestOther;
}

// ---- The position ----
/** The hand of the rival: the real one or another possible one. */
const RIVAL = memory.data(8, 8);
let cells: i32 = 0;
let users: i32 = 0;
let ply: i32 = 0;
let userLeft: i32 = 0;
let rivalLeft: i32 = 0;
let required: i32 = 0;
let searchProfile: i32 = 0;
let strategy: i32 = 0;

function pickProfile(): void {
  const profile = pick(cfg(11));
  searchProfile = load<i32>(PROFILES + (<usize>profile << 3));
  strategy = load<i32>(PROFILES + (<usize>profile << 3), 4);
}

/** The play of the rival: the place in its hand * 9 + the cell. */
function answer(): i32 {
  const weights = WEIGHTS + <usize>(strategy << 5);
  tile = load<i32>(weights);
  ownTurn = load<i32>(weights, 4);
  inHand = load<i32>(weights, 8);
  noise = load<i32>(weights, 12);
  hasPower = load<i32>(weights, 16) != 0;
  powers = POWERS + <usize>(strategy << 9);
  ownCount = cfg(9);
  for (let i = 0; i < ownCount; i++) store<u8>(OWN + i, load<u8>(RIVAL + i));
  goneOwn = ~rivalLeft & 31;
  if (cfg(15) || searchProfile & 16) {
    othersCount = cfg(7);
    for (let i = 0; i < othersCount; i++) store<u8>(OTHERS + i, load<u8>(HAND + i));
    goneOthers = ~userLeft & 31;
  } else {
    othersCount = 5;
    for (let i = 0; i < 5; i++) {
      const levels = <i32>load<u8>(OWN_HAND + i) / 11 + 1;
      const level = pick(levels);
      store<u8>(OTHERS + i, <u8>(level * 11 + pick(11)));
    }
    goneOthers = 0;
  }
  const free = 9 - ply;
  const depth = min(<i32>load<u8>(DEPTHS + <usize>((searchProfile & 7) * 9 + free - 1)), free);
  hasBound = 0;
  makeContext(CONTEXT, cells, users);
  look(0, max(1, depth), true, cells, users);
  return chosen;
}

/** The captures of one card with the normal comparison, for the combos. */
function normalOf(cell: i32, owners: i32, isUser: bool): i32 {
  const id = load<u8>(AT + cell);
  const own = valueOf(id);
  const change = changeOf(id, cell);
  let mask = 0;
  for (let lane = 0; lane < 4; lane++) {
    const d = load<u8>(NEXT + <usize>(cell * 4 + lane));
    if (d == 255 || !((boardCells >> d) & 1) || (((owners >> d) & 1) != 0) == isUser) continue;
    const other = load<u8>(AT + d);
    const facing = (valueOf(other) >> ((lane ^ 1) << 3)) & 255;
    if (<i32>((own >> (lane << 3)) & 255) + change > <i32>facing + changeOf(other, d)) mask |= 1 << d;
  }
  return mask;
}
let boardCells: i32 = 0;
/** The owners after a card goes to a cell, with the combos. The card must be in AT. */
function ownersAfter(filled: i32, before: i32, cell: i32, id: i32, isUser: bool): i32 {
  // The lanes of this cell only.
  let value: u32 = 0x50403020;
  let strength: u32 = 0;
  let present: u32 = 0;
  let rivals: u32 = 0;
  for (let lane = 0; lane < 4; lane++) {
    const d = load<u8>(NEXT + <usize>(cell * 4 + lane));
    if (d == 255 || !((filled >> d) & 1)) continue;
    const other = load<u8>(AT + d);
    const to: u32 = <u32>lane << 3;
    const facing = (valueOf(other) >> (<u32>(lane ^ 1) << 3)) & 255;
    const bit: u32 = (<u32>0x80) << to;
    value = (value & ~((<u32>255) << to)) | (facing << to);
    strength |= <u32>(<i32>facing + changeOf(other, d) + 2) << to;
    present |= bit;
    if ((((before >> d) & 1) != 0) != isUser) rivals |= bit;
  }
  const own = isUser ? before | (1 << cell) : before;
  if (!rivals) return own;
  store<u32>(SCRATCH + V_AT, value);
  store<u32>(SCRATCH + S_AT, strength);
  store<u32>(SCRATCH + P_AT, present);
  special = 0;
  let active = cellsOf(cell, taken(SCRATCH, cell, valueOf(id), changeOf(id, cell), rivals));
  let owners = isUser ? own | active : own & ~active;
  if (!special) return owners;
  boardCells = filled | (1 << cell);
  while (active) {
    let following = 0;
    for (let rest = active; rest; rest &= rest - 1) {
      const mask = normalOf(ctz(rest), owners, isUser);
      owners = isUser ? owners | mask : owners & ~mask;
      following |= mask;
    }
    active = following;
  }
  return owners;
}
const SCRATCH = memory.data(160, 16);

@inline function isUserPly(at: i32): bool { return ((at & 1) == 0) == isUserFirst; }
/** `required` has the cells that the user must own at the end. */
@inline function isWon(owners: i32, required: i32): bool {
  return popcnt(owners) + (isUserFirst ? 0 : 1) >= neededScore && (owners & required) == required;
}
@inline function requiredAfter(required: i32, index: i32, cell: i32, isUser: bool): i32 {
  if (!hasKept) return required;
  if (isUser) return required | (1 << cell);
  return index == rivalCard ? (required & ~NOT_PLAYED) | (1 << cell) : required;
}

/** Can the user get the goal against all the plays of the rival, with the hands known? */
function wins(at: i32, filled: i32, owners: i32, mine: i32, theirs: i32, required: i32): bool {
  if (at == 9) return isWon(owners, required);
  const isUser = isUserPly(at);
  const list = isUser ? HAND : RIVAL;
  const left = 9 - at;
  for (let cards = isUser ? mine : theirs; cards; cards &= cards - 1) {
    const index = ctz(cards);
    const id = load<u8>(list + index);
    for (let rest = ~filled & 511; rest; rest &= rest - 1) {
      const cell = ctz(rest);
      store<u8>(AT + cell, <u8>id);
      const after = ownersAfter(filled, owners, cell, id, isUser);
      const kept = requiredAfter(required, index, cell, isUser);
      const isWin = left == 1
        ? isWon(after, kept)
        : wins(at + 1, filled | (1 << cell), after, isUser ? mine & ~(1 << index) : mine, isUser ? theirs : theirs & ~(1 << index), kept);
      if (isWin == isUser) return isUser;
    }
  }
  return !isUser;
}

@inline function play(index: i32, cell: i32, isUser: bool): void {
  const id = load<u8>((isUser ? HAND : RIVAL) + index);
  store<u8>(AT + cell, <u8>id);
  users = ownersAfter(cells, users, cell, id, isUser);
  cells |= 1 << cell;
  required = requiredAfter(required, index, cell, isUser);
  if (isUser) userLeft &= ~(1 << index); else rivalLeft &= ~(1 << index);
  ply++;
}

// ---- The plays of the user ----
const MOVES = memory.data(64 * 2, 16);
const WINS = memory.data(64 * 4, 16);
const GAINS = memory.data(64 * 4, 16);
/** The places in HIDDEN of the cards that the rival played, in order. */
const PLAYED = memory.data(8, 8);
let playedCount: i32 = 0;

/** Another possible hand: first the cards that the user saw, and then other cards. */
function dealAgain(): void {
  const total = cfg(9);
  const known = cfg(8);
  const unique = cfg(10);
  let seen = 0;
  let isUniqueSeen = false;
  for (let i = 0; i < known + playedCount; i++) {
    const place = i < known ? i : <i32>load<u8>(PLAYED + i - known);
    if (i >= known && place < known) continue;
    const id = load<u8>(HIDDEN + place);
    store<u8>(RIVAL + seen, id);
    seen++;
    if (id == unique) isUniqueSeen = true;
  }
  if (unique >= 0 && !isUniqueSeen && seen < total && (<f64>next() / 4294967296.0) * 100.0 < load<f64>(PERCENT)) {
    store<u8>(RIVAL + seen, <u8>unique);
    seen++;
  }
  while (seen < total) {
    const level = pick(cfg(12));
    const id = load<u8>(LEVEL_CARDS + <usize>((level << 4) + pick(load<u8>(LEVEL_SIZES + level))));
    let isUsed = false;
    for (let i = 0; i < seen; i++) if (load<u8>(RIVAL + i) == id) isUsed = true;
    if (isUsed) continue;
    store<u8>(RIVAL + seen, id);
    seen++;
  }
}
/** The cards that the rival still has, as places in the hand of `dealAgain`. */
function leftAgain(): i32 {
  const known = cfg(8);
  let left = (1 << cfg(9)) - 1;
  let place = known;
  for (let i = 0; i < playedCount; i++) {
    const index: i32 = load<u8>(PLAYED + i);
    left &= ~(1 << (index < known ? index : place++));
  }
  return left;
}

/** Each hand and each play has its own random numbers, so their order is not important. */
@inline function mix(value: u32): u32 {
  value = (value ^ (value >> 16)) * 0x85ebca6b;
  value = (value ^ (value >> 13)) * 0xc2b2ae35;
  return value ^ (value >> 16);
}
const SAVED = memory.data(16, 16);

function searchPlay(): i32 {
  let open = 0;
  // The order of the plays: the captures, and then the cells.
  for (let rest = ~cells & 511; rest; rest &= rest - 1) {
    const cell = ctz(rest);
    for (let cards = userLeft; cards; cards &= cards - 1) {
      const index = ctz(cards);
      const id = load<u8>(HAND + index);
      store<u8>(AT + cell, <u8>id);
      const gain = popcnt(ownersAfter(cells, users, cell, id, true));
      let place = open++;
      while (place > 0 && load<i32>(GAINS + (<usize>(place - 1) << 2)) < gain) {
        store<i32>(GAINS + (<usize>place << 2), load<i32>(GAINS + (<usize>(place - 1) << 2)));
        store<u16>(MOVES + (<usize>place << 1), load<u16>(MOVES + (<usize>(place - 1) << 1)));
        place--;
      }
      store<i32>(GAINS + (<usize>place << 2), gain);
      store<u16>(MOVES + (<usize>place << 1), <u16>(index * 9 + cell));
    }
  }
  for (let i = 0; i < open; i++) store<i32>(WINS + (<usize>i << 2), 0);
  const cells0 = cells, users0 = users, ply0 = ply, user0 = userLeft, rival0 = leftAgain(), required0 = required;
  for (let hand = 1; hand <= 32 && open > 1; hand++) {
    const handSeed = pathSeed + <u32>hand * 0x9e3779b1;
    seed = mix(handSeed);
    dealAgain();
    pickProfile();
    for (let i = 0; i < open; i++) {
      const move = load<u16>(MOVES + (<usize>i << 1));
      seed = mix(handSeed + <u32>(move + 1) * 0x85ebca77);
      // The reference takes a number here, to select one of one profile.
      next();
      rivalLeft = rival0;
      play(move / 9, move % 9, true);
      if (ply < 9) {
        const reply = answer();
        play(reply / 9, reply % 9, false);
      }
      if (wins(ply, cells, users, userLeft, rivalLeft, required))
        store<i32>(WINS + (<usize>i << 2), load<i32>(WINS + (<usize>i << 2)) + 1);
      cells = cells0; users = users0; ply = ply0; userLeft = user0; required = required0;
    }
    if (hand < 3) continue;
    let most = 0;
    for (let i = 0; i < open; i++) most = max(most, load<i32>(WINS + (<usize>i << 2)));
    const least = <f64>most - 0.8 * Math.sqrt(<f64>hand);
    let kept = 0;
    for (let i = 0; i < open; i++) {
      const won = load<i32>(WINS + (<usize>i << 2));
      if (<f64>won < least) continue;
      store<i32>(WINS + (<usize>kept << 2), won);
      store<u16>(MOVES + (<usize>kept << 1), load<u16>(MOVES + (<usize>i << 1)));
      kept++;
    }
    open = kept;
  }
  let best = 0;
  for (let i = 1; i < open; i++)
    if (load<i32>(WINS + (<usize>i << 2)) > load<i32>(WINS + (<usize>best << 2))) best = i;
  return load<u16>(MOVES + (<usize>best << 1));
}

let pathSeed: u32 = 7;

/** Returns the slot of a key in the table of the known plays: the place of the key or a free one. */
function slotOf(key: u64): usize {
  let slot = <u32>((key * 0x9e3779b97f4a7c15) >> <u64>(64 - TABLE_BITS));
  while (true) {
    const place = TABLE + (<usize>slot << 4);
    const other = load<u64>(place);
    if (other == key || other == 0) return place;
    slot = (slot + 1) & ((1 << TABLE_BITS) - 1);
  }
}
/** Returns false if the table has no more space. */
export function addChoice(low: u32, high: u32, move: i32): bool {
  if (tableUsed > ((1 << TABLE_BITS) * 3) / 4) return false;
  const key = (<u64>high << 32) | <u64>low;
  const place = slotOf(key);
  if (load<u64>(place) == 0) tableUsed++;
  store<u64>(place, key);
  store<i32>(place, move, 8);
  return true;
}

/** Plays a match against the hand in HIDDEN. */
export function game(start: u32): bool {
  seed = start;
  cells = cfg(5);
  users = cfg(6);
  ply = cfg(4);
  userLeft = (1 << cfg(7)) - 1;
  rivalLeft = (1 << cfg(9)) - 1;
  required = cfg(19);
  playedCount = 0;
  for (let cell = 0; cell < 9; cell++) store<u8>(AT + cell, load<u8>(BOARD + cell));
  pickProfile();
  const search0 = searchProfile, strategy0 = strategy;
  let key: u64 = 1;
  pathSeed = 7;
  let isStart = true;
  while (ply < 9) {
    const isUser = isUserPly(ply);
    let move: i32;
    if (!isUser) {
      for (let i = 0; i < cfg(9); i++) store<u8>(RIVAL + i, load<u8>(HIDDEN + i));
      searchProfile = search0;
      strategy = strategy0;
      move = answer();
    } else if (isStart && cfg(13) >= 0) move = cfg(13) * 9 + cfg(14);
    else if (ply == 8) move = ctz(userLeft) * 9 + ctz(~cells & 511);
    else {
      const place = slotOf(key);
      if (load<u64>(place) == key) move = load<i32>(place, 8);
      else {
        const seed0 = seed;
        const rival0 = rivalLeft;
        for (let cell = 0; cell < 9; cell++) store<u8>(SAVED + cell, load<u8>(AT + cell));
        move = searchPlay();
        for (let cell = 0; cell < 9; cell++) store<u8>(AT + cell, load<u8>(SAVED + cell));
        for (let i = 0; i < cfg(9); i++) store<u8>(RIVAL + i, load<u8>(HIDDEN + i));
        seed = seed0;
        rivalLeft = rival0;
        const count = load<i32>(NEW_COUNT);
        if (addChoice(<u32>key, <u32>(key >> 32), move) && count < MOST_NEW) {
          const to = NEW_CHOICES + (<usize>count << 4);
          store<u64>(to, key);
          store<i32>(to, move, 8);
          store<i32>(NEW_COUNT, count + 1);
        }
      }
    }
    const index = move / 9;
    const cell = move % 9;
    // The rival has 110 cards, so its plays use 10 bits, and the ones of the user 6. A last play
    // of the user has no other options, and a longer path is not necessary.
    const code = isUser ? move : <i32>load<u8>(HIDDEN + index) * 9 + cell;
    key = (key << (isUser ? 6 : 10)) | <u64>code;
    pathSeed = pathSeed * 31 + <u32>code;
    isStart = false;
    if (!isUser) { store<u8>(PLAYED + playedCount, <u8>index); playedCount++; }
    play(index, cell, isUser);
  }
  return isWon(users, required);
}

/** One answer of the rival, for the tests: the position is in BOARD and the hands in HIDDEN and HAND. */
export function answerOf(start: u32, userMask: i32, rivalMask: i32): i32 {
  seed = start;
  cells = cfg(5);
  users = cfg(6);
  ply = cfg(4);
  userLeft = userMask;
  rivalLeft = rivalMask;
  for (let cell = 0; cell < 9; cell++) store<u8>(AT + cell, load<u8>(BOARD + cell));
  for (let i = 0; i < cfg(9); i++) store<u8>(RIVAL + i, load<u8>(HIDDEN + i));
  pickProfile();
  return answer();
}
