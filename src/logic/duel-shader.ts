// The matches of assembly/duel.ts as a shader for the graphics card. The names and the formats of
// the numbers are the same, and the matches are equal. WGSL has no recursion, so each level of the
// search is a different function.

/** The first number of each table. */
export const TABLES = {
  VALUES: 0,
  CHANGES: 128,
  POWERS: 1152,
  WEIGHTS: 2176,
  DEPTHS: 2240,
  PROFILES: 2312,
  OWN_HAND: 2344,
  HAND: 2352,
  LEVEL_SIZES: 2360,
  LEVEL_CARDS: 2376,
  CONFIG: 2632,
};
export const TABLES_SIZE = 2648;

/** The numbers of a match, or of a position with a question about the play of the user. */
export const GAME = {
  SEED: 0,
  /** 9 bits for the cells with cards, 9 for the cards of the user, and 5 for the cards of each hand. */
  POSITION: 1,
  BOARD: 2,
  RIVAL: 5,
  KEY_HIGH: 7,
  KEY_LOW: 8,
  PATH_SEED: 9,
  PROFILE: 10,
  STATUS: 11,
  /** The first play of the user plus one, or 0. */
  FIRST: 12,
  /** The places of the cards that the rival played, with 4 bits for each one. */
  PLAYED: 13,
  SEEN: 14,
  /** The cells that the user must own at the end. */
  REQUIRED: 15,
};
export const GAME_SIZE = 16;
export const STATUS = { LOST: 1, WON: 2, WITHOUT_CHOICE: 3, NEW: 4 };
/** The first bit of the captures in the result of a question. */
export const GAIN_BIT = 28;

export interface ShaderOptions {
  depth: number;
  hasElements: boolean;
  hasKept: boolean;
  hasPlus: boolean;
  hasPower: boolean;
  hasSame: boolean;
  hasWall: boolean;
  isUserFirst: boolean;
  /** The least score of the user. */
  score: number;
  /** The places for the known plays of the user: a power of 2. */
  slots: number;
}
const GROUP_SIZE = 64;

const createLevel = (
  l: number,
  last: boolean,
  { hasElements, hasPower }: ShaderOptions,
) => {
  const own = l % 2 === 0;
  const G = own ? 'goneOwn' : 'goneOthers',
    C = own ? 'OWN' : 'OTHERS',
    size = own ? 'ownCount' : 'othersCount';
  const better = own ? 'bestOwn < mine' : 'theirs < bestOther';
  const over = own ? 'bounds[L] < theirs' : 'mine < bounds[L]';
  const common = `
      let cell = ctx[${l * 9}u + c]; let user = cell.w;
      let r = ${own ? 'user' : '(cell.z & ~user)'};
      var lanes = 0u; var sp = 0u;
      if (r != 0u) { let t = taken(cell, c, ownV, ${hasElements ? 'changeOf(id, c)' : '0'}, r); lanes = t.x; sp = t.y; }`;
  const compare = `
      if (isFirst || ${better}) { isFirst = false; bestOwn = mine; bestOther = theirs; ${l ? '' : 'chosen = i * 9u + c;'} }
      if (hasBound[L] && ${over}) { stop = true; break; }`;
  const head = `
fn look${l}${last ? 'last' : ''}(left: u32, cells: u32, users: u32) {
  let L = ${l}u; var isFirst = true; var bestOwn = 0; var bestOther = 0; var stop = false;
  let free = ~cells & 511u;`;
  const tail = `
  hasBound[L] = true; bounds[L] = ${own ? 'bestOther' : 'bestOwn'}; ownResult = bestOwn; otherResult = bestOther;
}`;
  if (last)
    return `${head}
  var base = tile * (2 * (i32(countOneBits(cells & ~users)) + ${own ? 1 : 0}) - i32(countOneBits(cells)) - 1);
  ${
    hasPower
      ? `if (isPowered) {
    for (var rest = cells; rest != 0u; rest &= rest - 1u) { let c = firstTrailingBit(rest); let p = powerOf(BOARD[c]); base += select(p, -p, ((users >> c) & 1u) != 0u); }
    for (var i = 0u; i < ownCount; i++) { if (((goneOwn >> i) & 1u) == 0u) { base += (powerOf(OWN[i]) * inHand) >> 12u; } }
  }`
      : ''
  }
  for (var i = 0u; i < ${size} && !stop; i++) {
    if (((${G} >> i) & 1u) != 0u) { continue; }
    let id = ${C}[i]; let ownV = tables[id];
    for (var rest = free; rest != 0u; rest &= rest - 1u) {
      let c = firstTrailingBit(rest);${common}
      var score = base ${own ? '+' : '-'} 2 * tile * i32(countOneBits(lanes));
      ${
        hasPower
          ? `if (isPowered) {
        var more = powerOf(id);
        for (var k = lanes; k != 0u; k &= k - 1u) { more += 2 * powerOf(BOARD[(NEXT[c] >> (firstTrailingBit(k) - 7u)) & 255u]); }
        score ${own ? '+' : '-'}= more;
      }`
          : ''
      }
      if (isNoisy) { seed = seed * 1664525u + 1013904223u; score += i32((seed >> 17u) % 4097u); }
      let theirs = score;
      let mine = ${own ? 'select(score, (score * ownTurn) >> 12u, sp != 0u)' : 'score'};${compare}
    }
  }${tail}`;
  return `${head}
  if (left == 1u) { look${l}last(left, cells, users); return; }
  for (var i = 0u; i < ${size} && !stop; i++) {
    if (((${G} >> i) & 1u) != 0u) { continue; }
    let id = ${C}[i]; let ownV = tables[id];
    for (var rest = free; rest != 0u; rest &= rest - 1u) {
      let c = firstTrailingBit(rest);${common}
      let mask = cellsOf(c, lanes);
      for (var k = 0u; k < 9u; k++) { ctx[${(l + 1) * 9}u + k] = ctx[${l * 9}u + k]; }
      put(${(l + 1) * 9}u, c, id, ${own ? 'false' : 'true'});
      flip(${(l + 1) * 9}u, mask);
      ${hasPower ? 'BOARD[c] = id;' : ''}
      ${G} |= 1u << i;
      look${l + 1}(left - 1u, cells | (1u << c), ${own ? 'users & ~mask' : 'users | mask | (1u << c)'});
      ${G} &= ~(1u << i);
      let theirs = otherResult;
      let mine = ${own ? 'select(ownResult, (ownResult * ownTurn) >> 12u, sp != 0u)' : 'ownResult'};${compare}
    }
  }${tail}`;
};
/** `playGames` plays matches until the end, or until a play of the user that is not known. `tryPlays`
 * examines one play of the user against some hands. `addKnown` stores the plays of the user. */
export const createShader = (options: ShaderOptions) => {
  const { depth, hasElements, hasKept, hasPlus, hasSame } = options;
  const { hasWall, isUserFirst, score, slots } = options;
  const levels = Array.from({ length: depth }, (_, k) => depth - 1 - k)
    .map(
      (l) =>
        createLevel(l, true, options) +
        (l < depth - 1
          ? createLevel(l, false, options)
          : `
fn look${l}(left: u32, cells: u32, users: u32) { look${l}last(left, cells, users); }`),
    )
    .join('\n');
  return `
struct Game { w: array<u32, ${GAME_SIZE}> }
@group(0) @binding(0) var<storage, read> tables: array<u32>;
@group(0) @binding(1) var<storage, read_write> games: array<Game>;
@group(0) @binding(2) var<storage, read_write> known: array<u32>;
@group(0) @binding(3) var<storage, read> choices: array<Game>;
@group(0) @binding(4) var<storage, read_write> tasks: array<vec2<u32>>;
@group(0) @binding(5) var<storage, read> added: array<vec4<u32>>;
@group(0) @binding(6) var<uniform> counts: vec4<u32>;
const NEXT = array<u32, 9>(0x01ff03ffu, 0x020004ffu, 0xff0105ffu, 0x04ff0600u, 0x05030701u, 0xff040802u, 0x07ffff03u, 0x0806ff04u, 0xff07ff05u);
const EDGE = array<u32, 9>(0x00800080u, 0x00000080u, 0x80000080u, 0x00800000u, 0u, 0x80000000u, 0x00808000u, 0x00008000u, 0x80008000u);
const H = 0x80808080u; const ONE = 0x01010101u;
var<private> ctx: array<vec4<u32>, ${depth * 9}>;
var<private> BOARD: array<u32, 9>; var<private> OWN: array<u32, 5>; var<private> OTHERS: array<u32, 5>; var<private> RIVAL: array<u32, 5>;
var<private> ownCount: u32; var<private> othersCount: u32;
var<private> goneOwn: u32; var<private> goneOthers: u32; var<private> seed: u32; var<private> chosen: u32;
var<private> bounds: array<i32, ${depth}>; var<private> hasBound: array<bool, ${depth}>;
var<private> ownResult: i32; var<private> otherResult: i32;
var<private> tile: i32; var<private> ownTurn: i32; var<private> inHand: i32; var<private> isNoisy: bool; var<private> isPowered: bool; var<private> powers: u32;
var<private> cells: u32; var<private> users: u32; var<private> userLeft: u32; var<private> rivalLeft: u32; var<private> required: u32;
var<private> search: u32; var<private> strategy: u32;
fn config(i: u32) -> u32 { return tables[${TABLES.CONFIG}u + i]; }
fn powerOf(id: u32) -> i32 { return i32(tables[powers + id]); }
fn changeOf(id: u32, c: u32) -> i32 { ${hasElements ? `return i32(tables[${TABLES.CHANGES}u + id * 9u + c]);` : 'return 0;'} }
fn pick(n: u32) -> u32 { seed = seed * 1664525u + 1013904223u; return ((seed >> 16u) * n + (((seed & 65535u) * n) >> 16u)) >> 16u; }
fn put(at: u32, c: u32, id: u32, isUser: bool) {
  let value = tables[id]; let change = changeOf(id, c);
  for (var lane = 0u; lane < 4u; lane++) {
    let d = (NEXT[c] >> (lane * 8u)) & 255u;
    if (d == 255u) { continue; }
    let to = (lane ^ 1u) * 8u; let own = (value >> (lane * 8u)) & 255u; let keep = ~(255u << to);
    var x = ctx[at + d];
    x.x = (x.x & keep) | (own << to); x.y = (x.y & keep) | (u32(i32(own) + change + 2) << to); x.z |= 0x80u << to;
    if (isUser) { x.w |= 0x80u << to; }
    ctx[at + d] = x;
  }
}
fn flip(at: u32, m: u32) {
  for (var mask = m; mask != 0u; mask &= mask - 1u) {
    let c = firstTrailingBit(mask);
    for (var lane = 0u; lane < 4u; lane++) {
      let d = (NEXT[c] >> (lane * 8u)) & 255u;
      if (d != 255u) { ctx[at + d].w ^= 0x80u << ((lane ^ 1u) * 8u); }
    }
  }
}
fn cellsOf(c: u32, l: u32) -> u32 {
  var mask = 0u;
  for (var lanes = l; lanes != 0u; lanes &= lanes - 1u) { mask |= 1u << ((NEXT[c] >> (firstTrailingBit(lanes) - 7u)) & 255u); }
  return mask;
}
fn zero(x: u32) -> u32 { return (H - x) & H; }
fn plusGroup(sums: u32) -> u32 {
  var most = 1u; var group = 0u;
  for (var i = 1u; i < 4u; i++) {
    let sum = (sums >> (i * 8u)) & 255u; var count = 1u; var mask = 0x80u << (i * 8u);
    for (var j = 0u; j < i; j++) { if (((sums >> (j * 8u)) & 255u) == sum) { count++; mask |= 0x80u << (j * 8u); } }
    if (count > most) { most = count; group = mask; }
  }
  return group;
}
fn taken(cell: vec4<u32>, c: u32, own: u32, change: i32, rivals: u32) -> vec2<u32> {
  let result = (((own + u32(change + 2) * ONE) | H) - cell.y - ONE) & rivals;
  var by = 0u;
  ${
    hasSame
      ? `var equal = countOneBits(zero(own ^ cell.x) & cell.z);
  ${hasWall ? 'equal += countOneBits(zero(own ^ 0x0a0a0a0au) & EDGE[c]);' : ''}
  if (equal > 1u) { by = ((own | H) - cell.x) & rivals; }`
      : ''
  }
  ${hasPlus ? 'let sums = own + cell.x; if ((zero(sums ^ ((sums << 8u) | (sums >> 24u))) | zero(sums ^ ((sums << 16u) | (sums >> 16u)))) != 0u) { by |= plusGroup(sums) & rivals; }' : ''}
  return vec2(result | by, by);
}
${levels}
fn pickProfile() { let p = ${TABLES.PROFILES}u + pick(config(2u)) * 2u; search = tables[p]; strategy = tables[p + 1u]; }
fn answer() -> u32 {
  let w = ${TABLES.WEIGHTS}u + strategy * 8u;
  tile = i32(tables[w]); ownTurn = i32(tables[w + 1u]); inHand = i32(tables[w + 2u]); isNoisy = tables[w + 3u] > 1u; isPowered = tables[w + 4u] != 0u;
  powers = ${TABLES.POWERS}u + strategy * 128u;
  ownCount = config(5u); OWN = RIVAL; goneOwn = ~rivalLeft & 31u;
  if (config(0u) != 0u || (search & 16u) != 0u) {
    othersCount = config(3u); goneOthers = ~userLeft & 31u;
    for (var i = 0u; i < 5u; i++) { OTHERS[i] = tables[${TABLES.HAND}u + i]; }
  } else {
    othersCount = 5u; goneOthers = 0u;
    for (var i = 0u; i < 5u; i++) { let l = pick(tables[${TABLES.OWN_HAND}u + i] / 11u + 1u); OTHERS[i] = l * 11u + pick(11u); }
  }
  let free = 9u - countOneBits(cells);
  let deep = max(1u, min(free, tables[${TABLES.DEPTHS}u + (search & 7u) * 9u + free - 1u]));
  for (var i = 0u; i < ${depth}u; i++) { hasBound[i] = false; }
  for (var c = 0u; c < 9u; c++) { ctx[c] = vec4(0x50403020u, 0u, 0u, 0u); }
  for (var rest = cells; rest != 0u; rest &= rest - 1u) { let c = firstTrailingBit(rest); put(0u, c, BOARD[c], ((users >> c) & 1u) != 0u); }
  look0(deep, cells, users);
  return chosen;
}
fn normalOf(cell: u32, filled: u32, owners: u32, isUser: bool) -> u32 {
  let id = BOARD[cell]; let own = tables[id]; let change = changeOf(id, cell); var mask = 0u;
  for (var lane = 0u; lane < 4u; lane++) {
    let d = (NEXT[cell] >> (lane * 8u)) & 255u;
    if (d == 255u || ((filled >> d) & 1u) == 0u || (((owners >> d) & 1u) != 0u) == isUser) { continue; }
    let facing = (tables[BOARD[d]] >> ((lane ^ 1u) * 8u)) & 255u;
    if (i32((own >> (lane * 8u)) & 255u) + change > i32(facing) + changeOf(BOARD[d], d)) { mask |= 1u << d; }
  }
  return mask;
}
fn ownersAfter(filled: u32, before: u32, cell: u32, id: u32, isUser: bool) -> u32 {
  var x = vec4(0x50403020u, 0u, 0u, 0u); var rivals = 0u;
  for (var lane = 0u; lane < 4u; lane++) {
    let d = (NEXT[cell] >> (lane * 8u)) & 255u;
    if (d == 255u || ((filled >> d) & 1u) == 0u) { continue; }
    let to = lane * 8u; let facing = (tables[BOARD[d]] >> ((lane ^ 1u) * 8u)) & 255u; let bit = 0x80u << to;
    x.x = (x.x & ~(255u << to)) | (facing << to); x.y |= u32(i32(facing) + changeOf(BOARD[d], d) + 2) << to; x.z |= bit;
    if ((((before >> d) & 1u) != 0u) != isUser) { rivals |= bit; }
  }
  let own = select(before, before | (1u << cell), isUser);
  if (rivals == 0u) { return own; }
  let t = taken(x, cell, tables[id], changeOf(id, cell), rivals);
  var act = cellsOf(cell, t.x);
  var owners = select(own & ~act, own | act, isUser);
  if (t.y == 0u) { return owners; }
  let now = filled | (1u << cell);
  while (act != 0u) {
    var following = 0u;
    for (var rest = act; rest != 0u; rest &= rest - 1u) {
      let mask = normalOf(firstTrailingBit(rest), now, owners, isUser);
      owners = select(owners & ~mask, owners | mask, isUser); following |= mask;
    }
    act = following;
  }
  return owners;
}
fn isUserPly(at: u32) -> bool { return ((at & 1u) == 0u) == ${isUserFirst}; }
fn isWon(owners: u32, must: u32) -> bool { return countOneBits(owners) + ${isUserFirst ? 0 : 1}u >= ${score}u && (owners & must) == must; }
fn requiredAfter(before: u32, index: u32, c: u32, isUser: bool) -> u32 {
  ${
    hasKept
      ? `if (isUser) { return before | (1u << c); }
  if (index + 1u == config(8u)) { return (before & 511u) | (1u << c); }`
      : ''
  }
  return before;
}
fn handOf(i: u32) -> u32 { return tables[${TABLES.HAND}u + i]; }
var<private> sCells: array<u32, 10>; var<private> sUsers: array<u32, 10>; var<private> sLeft: array<vec2<u32>, 10>; var<private> sCards: array<u32, 10>; var<private> sRest: array<u32, 10>; var<private> sRequired: array<u32, 10>;
fn wins() -> bool {
  let start = countOneBits(cells);
  if (start == 9u) { return isWon(users, required); }
  var d = start; sRequired[d] = required; sCells[d] = cells; sUsers[d] = users; sLeft[d] = vec2(rivalLeft, userLeft);
  sCards[d] = select(rivalLeft, userLeft, isUserPly(d)); sRest[d] = ~cells & 511u;
  loop {
    let isUser = isUserPly(d); var isUp = false; var value = false;
    if (sRest[d] == 0u) { sCards[d] &= sCards[d] - 1u; sRest[d] = ~sCells[d] & 511u; }
    if (sCards[d] == 0u) { isUp = true; value = !isUser; }
    else {
      let index = firstTrailingBit(sCards[d]); let c = firstTrailingBit(sRest[d]); sRest[d] &= sRest[d] - 1u;
      let id = select(RIVAL[index], handOf(index), isUser);
      BOARD[c] = id;
      let after = ownersAfter(sCells[d], sUsers[d], c, id, isUser);
      let must = requiredAfter(sRequired[d], index, c, isUser);
      if (d == 8u) { value = isWon(after, must); isUp = value == isUser; }
      else {
        sCells[d + 1u] = sCells[d] | (1u << c); sUsers[d + 1u] = after; sRequired[d + 1u] = must;
        sLeft[d + 1u] = select(vec2(sLeft[d].x & ~(1u << index), sLeft[d].y), vec2(sLeft[d].x, sLeft[d].y & ~(1u << index)), isUser);
        d++;
        sCards[d] = select(sLeft[d].x, sLeft[d].y, !isUser); sRest[d] = ~sCells[d] & 511u;
      }
    }
    while (isUp) {
      if (d == start) { return value; }
      d--;
      isUp = value == isUserPly(d);
    }
  }
}
fn play(chosenPlay: u32, isUser: bool) {
  let index = chosenPlay / 9u; let c = chosenPlay % 9u; let id = select(RIVAL[index], handOf(index), isUser);
  BOARD[c] = id; users = ownersAfter(cells, users, c, id, isUser); cells |= 1u << c; required = requiredAfter(required, index, c, isUser);
  if (isUser) { userLeft &= ~(1u << index); } else { rivalLeft &= ~(1u << index); }
}
fn mixed(v: u32) -> u32 { var x = (v ^ (v >> 16u)) * 0x85ebca6bu; x = (x ^ (x >> 13u)) * 0xc2b2ae35u; return x ^ (x >> 16u); }
fn byteOf(word: u32, i: u32) -> u32 { return (word >> ((i & 3u) * 8u)) & 255u; }

@compute @workgroup_size(${GROUP_SIZE})
fn playGames(@builtin(global_invocation_id) g: vec3<u32>) {
  if (g.x >= counts.x) { return; }
  var w = games[g.x].w; required = w[${GAME.REQUIRED}];
  seed = w[${GAME.SEED}]; cells = w[${GAME.POSITION}] & 511u; users = (w[${GAME.POSITION}] >> 9u) & 511u; userLeft = (w[${GAME.POSITION}] >> 18u) & 31u; rivalLeft = (w[${GAME.POSITION}] >> 23u) & 31u;
  for (var c = 0u; c < 9u; c++) { BOARD[c] = byteOf(w[${GAME.BOARD}u + c / 4u], c); }
  for (var i = 0u; i < 5u; i++) { RIVAL[i] = byteOf(w[${GAME.RIVAL}u + i / 4u], i); }
  if (w[${GAME.STATUS}] == ${STATUS.NEW}u) { pickProfile(); w[${GAME.PROFILE}] = search | (strategy << 8u); }
  search = w[${GAME.PROFILE}] & 255u; strategy = w[${GAME.PROFILE}] >> 8u;
  var status = 0u;
  loop {
    let ply = countOneBits(cells);
    if (ply == 9u) { status = select(${STATUS.LOST}u, ${STATUS.WON}u, isWon(users, required)); break; }
    let isUser = isUserPly(ply); var chosenPlay = 0u;
    if (!isUser) { chosenPlay = answer(); }
    else if (w[${GAME.FIRST}] != 0u) { chosenPlay = w[${GAME.FIRST}] - 1u; }
    else if (ply == 8u) { chosenPlay = firstTrailingBit(userLeft) * 9u + firstTrailingBit(~cells & 511u); }
    else {
      var slot = mixed(w[${GAME.KEY_LOW}] ^ mixed(w[${GAME.KEY_HIGH}])) & ${slots - 1}u; var found = 0u;
      loop {
        let entry = known[slot * 3u + 2u];
        if (entry == 0u || (known[slot * 3u] == w[${GAME.KEY_HIGH}] && known[slot * 3u + 1u] == w[${GAME.KEY_LOW}])) { found = entry; break; }
        slot = (slot + 1u) & ${slots - 1}u;
      }
      if (found == 0u) { status = ${STATUS.WITHOUT_CHOICE}u; break; }
      chosenPlay = found - 1u;
    }
    w[${GAME.FIRST}] = 0u;
    let code = select(RIVAL[chosenPlay / 9u] * 9u + chosenPlay % 9u, chosenPlay, isUser);
    let bits = select(10u, 6u, isUser);
    w[${GAME.KEY_HIGH}] = (w[${GAME.KEY_HIGH}] << bits) | (w[${GAME.KEY_LOW}] >> (32u - bits)); w[${GAME.KEY_LOW}] = (w[${GAME.KEY_LOW}] << bits) | code; w[${GAME.PATH_SEED}] = w[${GAME.PATH_SEED}] * 31u + code;
    if (!isUser) { w[${GAME.PLAYED}] = (w[${GAME.PLAYED}] << 4u) | (chosenPlay / 9u + 1u); }
    play(chosenPlay, isUser);
  }
  w[${GAME.SEED}] = seed; w[${GAME.POSITION}] = cells | (users << 9u) | (userLeft << 18u) | (rivalLeft << 23u); w[${GAME.STATUS}] = status; w[${GAME.REQUIRED}] = required;
  for (var i = 0u; i < 3u; i++) { w[${GAME.BOARD}u + i] = 0u; }
  for (var c = 0u; c < 9u; c++) { if (((cells >> c) & 1u) != 0u) { w[${GAME.BOARD}u + c / 4u] |= BOARD[c] << ((c & 3u) * 8u); } }
  games[g.x].w = w;
}

fn deal(seen: u32) {
  let total = config(5u); var count = seen; let unique = config(6u); var isSeen = false;
  for (var i = 0u; i < seen; i++) { if (RIVAL[i] + 1u == unique) { isSeen = true; } }
  if (unique != 0u && !isSeen && seen < total) {
    seed = seed * 1664525u + 1013904223u;
    if (seed < config(7u)) { RIVAL[count] = unique - 1u; count++; }
  }
  while (count < total) {
    let l = pick(config(1u)); let id = tables[${TABLES.LEVEL_CARDS}u + l * 16u + pick(tables[${TABLES.LEVEL_SIZES}u + l])];
    var isUsed = false;
    for (var i = 0u; i < count; i++) { if (RIVAL[i] == id) { isUsed = true; } }
    if (!isUsed) { RIVAL[count] = id; count++; }
  }
}
@compute @workgroup_size(${GROUP_SIZE})
fn tryPlays(@builtin(global_invocation_id) g: vec3<u32>) {
  if (g.x >= counts.y) { return; }
  let task = tasks[g.x]; let w = choices[task.x].w;
  let chosenPlay = task.y & 63u; let firstHand = (task.y >> 6u) & 63u; let to = (task.y >> 12u) & 63u;
  var result = 0u;
  for (var hand = firstHand; hand <= to; hand++) {
    required = w[${GAME.REQUIRED}];
    cells = w[${GAME.POSITION}] & 511u; users = (w[${GAME.POSITION}] >> 9u) & 511u; userLeft = (w[${GAME.POSITION}] >> 18u) & 31u; rivalLeft = (w[${GAME.POSITION}] >> 23u) & 31u;
    for (var c = 0u; c < 9u; c++) { BOARD[c] = byteOf(w[${GAME.BOARD}u + c / 4u], c); }
    for (var i = 0u; i < 5u; i++) { RIVAL[i] = byteOf(w[${GAME.RIVAL}u + i / 4u], i); }
    let handSeed = w[${GAME.PATH_SEED}] + hand * 0x9e3779b1u;
    seed = mixed(handSeed); deal(w[${GAME.SEEN}]); pickProfile();
    seed = mixed(handSeed + (chosenPlay + 1u) * 0x85ebca77u); seed = seed * 1664525u + 1013904223u;
    play(chosenPlay, true);
    if (hand == firstHand) { result |= countOneBits(users) << ${GAIN_BIT}u; }
    if (countOneBits(cells) < 9u) { play(answer(), false); }
    if (wins()) { result |= 1u << (hand - firstHand); }
  }
  tasks[g.x].x = result;
}
@compute @workgroup_size(${GROUP_SIZE})
fn addKnown(@builtin(global_invocation_id) g: vec3<u32>) {
  if (g.x >= counts.z) { return; }
  let a = added[g.x]; known[a.x * 3u] = a.y; known[a.x * 3u + 1u] = a.z; known[a.x * 3u + 2u] = a.w;
}`;
};

export const groupsFor = (count: number) => Math.ceil(count / GROUP_SIZE);
