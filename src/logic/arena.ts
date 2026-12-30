import { ALL_ELEMENTS, type Element } from '@/models/element';
import { cardOf, isCard } from './cards';

/** The rules that change what a card does on the board. `sameWall` has no effect without `same`. */
export const BOARD_RULES = ['same', 'plus', 'sameWall', 'elemental'] as const;
export type BoardRule = (typeof BOARD_RULES)[number];

export const OWNERS = ['player', 'rival'] as const;
export type Owner = (typeof OWNERS)[number];
export const otherOwner = (owner: Owner): Owner =>
  owner === 'player' ? 'rival' : 'player';

export interface PlacedCard {
  id: number;
  owner: Owner;
  /** Who played the card. Only a match needs it, because the owner changes. */
  playedBy?: Owner;
}
export interface Cell {
  card?: PlacedCard;
  element?: Element;
}
export type Board = readonly Cell[];

const SIZE = 3;
const CELL_COUNT = SIZE * SIZE;
export const EMPTY_BOARD: Board = Array.from(
  { length: CELL_COUNT },
  () => ({}),
);
const HIGHEST_VALUE = 10;

/** In the order in which the game examines them, which decides between two equal pairs of the rule Plus. */
export const SIDES = ['top', 'bottom', 'left', 'right'] as const;
export type Side = (typeof SIDES)[number];
const SIDE: Record<
  Side,
  { value: number; opposite: number; x: number; y: number }
> = {
  top: { value: 0, opposite: 3, x: 0, y: -1 },
  bottom: { value: 3, opposite: 0, x: 0, y: 1 },
  left: { value: 1, opposite: 2, x: -1, y: 0 },
  right: { value: 2, opposite: 1, x: 1, y: 0 },
};

export type Cause = 'same' | 'plus' | 'normal' | 'combo';
/** How a card changes its owner: together with the other cards of the same step. */
export interface Turn {
  step: number;
  /** The side of the capturing card that touches it. */
  side: Side;
}
export interface PlayResult {
  board: Board;
  cell: number;
  /** The cards that change their owner. */
  captures: ReadonlyMap<number, Cause>;
  turns: ReadonlyMap<number, Turn>;
  /** The cards that make the rule Same or Plus, of the two owners. */
  matches: ReadonlySet<number>;
  /** The sum of the rule Plus. */
  sum?: number;
  /** The edges of the board that make the rule Same. */
  walls: readonly Side[];
  rules: ReadonlySet<BoardRule>;
}

const neighborOf = (cell: number, side: Side) => {
  const x = (cell % SIZE) + SIDE[side].x;
  const y = Math.floor(cell / SIZE) + SIDE[side].y;
  return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? null : y * SIZE + x;
};

/** The change of the numbers of a card because of the element of its cell. */
export const modifierOf = (
  { card, element }: Cell,
  rules: ReadonlySet<BoardRule>,
) => {
  if (!card || !element || !rules.has('elemental')) return 0;
  return cardOf(card.id).element === element ? 1 : -1;
};

interface Contact {
  side: Side;
  cell: number;
  card: PlacedCard;
  own: number;
  other: number;
}
const contactsOf = (board: Board, cell: number): Contact[] => {
  const card = board[cell].card;
  if (!card) return [];
  return SIDES.flatMap((side) => {
    const next = neighborOf(cell, side);
    const other = next === null ? undefined : board[next].card;
    if (next === null || !other) return [];
    return {
      side,
      cell: next,
      card: other,
      own: cardOf(card.id).values[SIDE[side].value],
      other: cardOf(other.id).values[SIDE[side].opposite],
    };
  });
};

/**
 * Puts a card on an empty cell. This does the same steps as the code of the card game on the disc
 * (offsets 0x49d4 to 0x5150 of its module): Same, then Plus, then the normal comparison. A combo
 * starts only after Same or Plus, and then all the cards that changed their owner compare their numbers.
 */
export const playCard = (
  before: Board,
  cell: number,
  card: PlacedCard,
  rules: ReadonlySet<BoardRule>,
): PlayResult => {
  const board = before.map((entry, index) =>
    index === cell ? { ...entry, card } : entry,
  );
  const captures = new Map<number, Cause>();
  const turns = new Map<number, Turn>();
  const matches = new Set<number>();
  const walls: Side[] = [];
  const { owner } = card;
  let sum: number | undefined;

  const capture = (contacts: Contact[], cause: Cause, step = 0) => {
    const taken = contacts.filter(
      (contact) => board[contact.cell].card?.owner !== owner,
    );
    for (const { cell: next, card: other, side } of taken) {
      board[next] = { ...board[next], card: { ...other, owner } };
      captures.set(next, cause);
      turns.set(next, { step, side });
    }
    return taken.map((contact) => contact.cell);
  };
  const contacts = contactsOf(board, cell);

  const applySame = () => {
    const equal = contacts.filter(({ own, other }) => own === other);
    const edges = rules.has('sameWall')
      ? SIDES.filter(
          (side) =>
            neighborOf(cell, side) === null &&
            cardOf(card.id).values[SIDE[side].value] === HIGHEST_VALUE,
        )
      : [];
    if (equal.length + edges.length < 2) return [];
    // The rule takes also the lower numbers next to the card, without the changes of the elements.
    const taken = capture(
      contacts.filter(({ own, other }) => own >= other),
      'same',
    );
    if (!taken.length) return [];
    for (const contact of equal) matches.add(contact.cell);
    walls.push(...edges);
    return taken;
  };

  const applyPlus = () => {
    const sums = [...Map.groupBy(contacts, ({ own, other }) => own + other)];
    const most = Math.max(0, ...sums.map(([, list]) => list.length));
    if (most < 2) return [];
    // With two pairs, the first complete one counts.
    const [pair] = sums
      .map(([, list]) => list)
      .filter((list) => list.length === most)
      .sort(
        (a, b) => contacts.indexOf(a[most - 1]) - contacts.indexOf(b[most - 1]),
      );
    const taken = capture(pair, 'plus');
    if (!taken.length) return [];
    for (const contact of pair) matches.add(contact.cell);
    sum = pair[0].own + pair[0].other;
    return taken;
  };

  const compare = (from: number, cause: Cause, step = 0) => {
    const own = modifierOf(board[from], rules);
    return capture(
      contactsOf(board, from).filter(
        (contact) =>
          contact.own + own >
          contact.other + modifierOf(board[contact.cell], rules),
      ),
      cause,
      step,
    );
  };

  const bySpecialRules = [
    ...(rules.has('same') ? applySame() : []),
    ...(rules.has('plus') ? applyPlus() : []),
  ];
  let active = [...bySpecialRules, ...compare(cell, 'normal')];
  if (bySpecialRules.length)
    for (let step = 1; active.length; step++)
      active = active.flatMap((from) => compare(from, 'combo', step));

  return { board, cell, captures, turns, matches, sum, walls, rules };
};

/** The game shows a word for Same or Plus, and marks the cards that make the rule. */
export const isSpecial = ({ captures }: PlayResult) =>
  [...captures.values()].some((cause) => cause === 'same' || cause === 'plus');

export const countCards = (board: Board, owner: Owner) =>
  board.filter(({ card }) => card?.owner === owner).length;

/** One comparison of a play. The sides are those of the card that compares. */
export interface Step {
  /** The cell of the card that compares, and of the other card. Without the other card, it is the edge. */
  from: number;
  to?: number;
  side: Side;
  /** The printed numbers. */
  own: number;
  other: number;
  /** The changes of the elements, if the comparison uses them. */
  ownChange: number;
  otherChange: number;
  relation: 'equal' | 'sum' | 'greater' | 'less' | 'wall';
  /** Without a cause, the card did not change its owner. */
  cause?: Cause;
  /** The card makes the rule, but it already had the same owner. */
  isOwn: boolean;
}

const NO_CHANGES = { ownChange: 0, otherChange: 0 };
const relationOf = (
  own: number,
  other: number,
  { ownChange, otherChange }: typeof NO_CHANGES,
) => {
  const difference = own + ownChange - (other + otherChange);
  if (difference === 0) return 'equal';
  return difference > 0 ? 'greater' : 'less';
};

/** The comparisons that explain a play: first the played card, and then the combos. */
export const stepsOf = ({
  board,
  cell,
  captures,
  matches,
  sum,
  turns,
  walls,
  rules,
}: PlayResult): Step[] => {
  const owner = board[cell].card?.owner;
  const changesOf = (from: number, to: number) => ({
    ownChange: modifierOf(board[from], rules),
    otherChange: modifierOf(board[to], rules),
  });
  const hasPrintedRule = rules.has('same') || rules.has('plus');
  const first = contactsOf(board, cell).flatMap(
    ({ side, cell: to, card, own, other }): Step[] => {
      const cause = turns.get(to)?.step === 0 ? captures.get(to) : undefined;
      const isMatch = matches.has(to);
      const isOwn = !captures.has(to) && card.owner === owner;
      if (isOwn && !isMatch) return [];
      const isSum =
        cause === 'plus' ||
        (isMatch && own !== other && own + other === sum && cause !== 'same');
      const isPrinted = cause ? cause !== 'normal' : isMatch || hasPrintedRule;
      const changes = isPrinted ? NO_CHANGES : changesOf(cell, to);
      const relation = isSum ? 'sum' : relationOf(own, other, changes);
      return [
        {
          from: cell,
          to,
          side,
          own,
          other,
          ...changes,
          relation,
          cause,
          isOwn,
        },
      ];
    },
  );
  const edges = walls.map(
    (side): Step => ({
      from: cell,
      side,
      own: HIGHEST_VALUE,
      other: HIGHEST_VALUE,
      ...NO_CHANGES,
      relation: 'wall',
      isOwn: true,
    }),
  );
  const combos = [...turns]
    .filter(([, { step }]) => step > 0)
    .flatMap(([to, { side }]): Step[] => {
      const from = SIDES.map((other) => neighborOf(to, other)).find(
        (next) => next !== null && neighborOf(next, side) === to,
      );
      const contact =
        typeof from === 'number' &&
        contactsOf(board, from).find((other) => other.side === side);
      if (typeof from !== 'number' || !contact) return [];
      const { own, other } = contact;
      const changes = changesOf(from, to);
      const relation = relationOf(own, other, changes);
      return [
        {
          from,
          to,
          side,
          own,
          other,
          ...changes,
          relation,
          cause: 'combo',
          isOwn: false,
        },
      ];
    });
  return [...edges, ...first, ...combos];
};

const isOwner = (value: unknown): value is Owner =>
  OWNERS.includes(value as Owner);
export const isBoardRule = (value: unknown): value is BoardRule =>
  BOARD_RULES.includes(value as BoardRule);

/** Reads a board from the storage of the browser. */
export const parseBoard = (value: unknown): Board => {
  if (!Array.isArray(value) || value.length !== CELL_COUNT) return EMPTY_BOARD;
  return value.map((entry) => {
    const { card, element } = Object(entry);
    const { id, owner } = Object(card);
    return {
      ...(Number.isInteger(id) &&
        isCard(id) &&
        isOwner(owner) && { card: { id, owner } }),
      ...(ALL_ELEMENTS.includes(element) && { element }),
    };
  });
};
