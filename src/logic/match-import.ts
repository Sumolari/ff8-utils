import type { Element } from '@/models/element';
import { ALL_ELEMENTS } from '@/models/element';
import { type Board, type Owner, otherOwner } from './arena';
import { cardOf } from './cards';
import type { FoundMatch } from './match-picture';

/** A match as a picture shows it, with the corrections of the user. */
export interface SeenMatch {
  cells: {
    card?: { id: number; owner: Owner };
    element?: Element;
    /** The change of the numbers of the card by the element of the cell. */
    mark?: 1 | -1;
  }[];
  /** The cards that are not played, from the top to the bottom. Null is a card face down. */
  hands: Record<Owner, (number | null)[]>;
  turn?: Owner;
}

const HAND_SIZE = 5;
type Hand = (number | null)[];

export const seenFrom = ({ cells, hands, turn }: FoundMatch): SeenMatch => {
  const handOf = (owner: Owner) =>
    hands[owner].map((card) => card?.id ?? null).reverse();
  return {
    cells,
    hands: { player: handOf('player'), rival: handOf('rival') },
    turn,
  };
};

export const seenCards = ({ cells, hands }: SeenMatch) =>
  [
    ...cells.map(({ card }) => card?.id),
    ...hands.player,
    ...hands.rival,
  ].filter((id) => id !== null && id !== undefined);

type SeenCell = SeenMatch['cells'][number];

/** The element of a cell. Null: a card covers it, and only its change is known. */
export const elementIn = ({ card, element, mark }: SeenCell) => {
  if (element || !card || !mark) return element;
  return mark === 1 ? cardOf(card.id).element : null;
};
export const markIn = ({ card, element, mark }: SeenCell) => {
  if (!card || !element) return mark;
  return cardOf(card.id).element === element ? 1 : -1;
};

/** A card covers the element of its cell. If the card has a different one, the picture does not tell which. */
const elementBelow = (id: number, mark?: 1 | -1) => {
  if (!mark) return undefined;
  const { element } = cardOf(id);
  return mark === 1 ? element : ALL_ELEMENTS.find((other) => other !== element);
};

/** Without a difference between the hands, only the arrow of the game shows who started. */
const starterOf = ({ hands: { player, rival }, turn }: SeenMatch): Owner => {
  if (player.length !== rival.length)
    return player.length < rival.length ? 'player' : 'rival';
  return turn ?? 'player';
};

/** Each player played one card in each turn, so the number of cards tells if the picture is complete. */
export const isPossible = ({ cells, hands: { player, rival } }: SeenMatch) => {
  const played = cells.filter(({ card }) => card).length;
  return (
    Math.max(player.length, rival.length) <= HAND_SIZE &&
    Math.abs(player.length - rival.length) <= 1 &&
    played + player.length + rival.length === 2 * HAND_SIZE
  );
};

/** The cards of the board that the user played. The captured cards do not tell it, so the others are the first ones. */
const playedByUser = ({ cells, hands }: SeenMatch, certain?: number) => {
  const order = (owner: Owner, id: number) => {
    if (id === certain) return 2;
    return owner === 'player' ? 0 : 1;
  };
  return new Set(
    cells
      .flatMap(({ card }, cell) =>
        card ? { cell, order: order(card.owner, card.id) } : [],
      )
      .sort((a, b) => a.order - b.order)
      .slice(0, HAND_SIZE - hands.player.length)
      .map(({ cell }) => cell),
  );
};

/** The state of the solver. Null: the picture does not have all the cards. `certain` is a card that the rival has. */
export const matchFrom = (seen: SeenMatch, certain?: number) => {
  if (!isPossible(seen)) return null;
  const mine = playedByUser(seen, certain);
  const board: Board = seen.cells.map(({ card, element, mark }, cell) => {
    if (!card) return element ? { element } : {};
    const playedBy = mine.has(cell) ? 'player' : 'rival';
    const below = element ?? elementBelow(card.id, mark);
    return { card: { ...card, playedBy }, ...(below && { element: below }) };
  });
  const handOf = (owner: Owner): Hand => [
    ...board.flatMap(({ card }) => (card?.playedBy === owner ? card.id : [])),
    ...seen.hands[owner],
  ];
  const rival = handOf('rival');
  const unknown = rival.indexOf(null);
  if (
    certain !== undefined &&
    unknown >= 0 &&
    !seenCards(seen).includes(certain)
  )
    rival[unknown] = certain;
  return {
    board,
    hands: { player: handOf('player'), rival },
    starter: starterOf(seen),
  };
};

/** Who plays now, if the number of cards tells it. */
export const certainTurn = (seen: SeenMatch): Owner | undefined => {
  const { player, rival } = seen.hands;
  return player.length === rival.length
    ? undefined
    : otherOwner(starterOf(seen));
};
