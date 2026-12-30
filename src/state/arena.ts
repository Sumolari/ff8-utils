import { batch, computed, signal } from '@preact/signals';
import {
  type Board,
  type BoardRule,
  type Cell,
  EMPTY_BOARD,
  type Owner,
  otherOwner,
  type PlacedCard,
  type PlayResult,
  playCard,
} from '@/logic/arena';
import type { Element } from '@/models/element';

export interface HeldCard extends PlacedCard {
  /** The cell that the card comes from. */
  from: number | null;
  /** The place of the hand that the card comes from. */
  slot?: string;
}

/** In a match, the players put the cards in turns, and the cards of the board do not move. */
interface MatchRules {
  canPlay: (card: HeldCard) => boolean;
  onPlay: (card: HeldCard) => void;
  /** The user drops a card on a place of a hand, or out of it. */
  onDrop: (card: HeldCard, target: string) => void;
}

/** A card that is not on the board, and its place in the sequence of plays, from 1. */
export interface NumberedPlay {
  id: number;
  owner: Owner;
  number: number;
  /** The answers of the other player can make a different play better. */
  canChange?: boolean;
}

interface ArenaOptions {
  start?: Board;
  rules?: readonly BoardRule[];
  /** The only cell that accepts a card, and then the cards of the board do not move. */
  goal?: number;
  match?: MatchRules;
}

/** A page can have many boards, but the user holds only one card. */
let cancelActive = () => {};

/** The state of a board and the actions of the user on it. */
export const createArena = ({
  start = EMPTY_BOARD,
  rules = [],
  goal,
  match,
}: ArenaOptions = {}) => {
  const board = signal<Board>(start);
  const boardRules = signal<ReadonlySet<BoardRule>>(new Set(rules));
  const rulesOpen = signal(false);
  /** The owner of the next card that the user takes from the list. */
  const nextOwner = signal<Owner>('player');
  const history = signal<readonly Board[]>([]);
  const canUndo = computed(() => history.value.length > 0);

  const heldCard = signal<HeldCard | null>(null);
  const isDraggingCard = signal(false);
  /** The cell below the held card, the area that removes a card (`out`) or a place of a hand. */
  const cardTarget = signal<number | string | null>(null);
  /** The cell of the play that the match solver recommends. */
  const hint = signal<number | null>(null);
  /** The next plays of the two sides, by their cells, when the match solver knows all of them. */
  const nextPlays = signal<ReadonlyMap<number, NumberedPlay>>(new Map());
  const selectedCell = signal<number | null>(null);
  /** The last play stays in the text below the board until the board changes. */
  const lastPlay = signal<PlayResult | null>(null);
  /** The board shows the movements of the last play until the user takes a card or changes something. */
  const isPlayMoving = signal(false);

  const withoutCard = (cells: Board, cell: number | null) =>
    cells.map((entry, index) =>
      index === cell ? { element: entry.element } : entry,
    );
  const boardOfHeld = computed(() =>
    withoutCard(board.value, heldCard.value?.from ?? null),
  );
  const canPlace = (cell: number) =>
    heldCard.value !== null &&
    cell !== heldCard.value.from &&
    (goal === undefined || goal === cell) &&
    (!match || match.canPlay(heldCard.value)) &&
    !board.value[cell].card;

  const resultAt = (cell: number) => {
    if (!heldCard.value || !canPlace(cell)) return null;
    const { id, owner } = heldCard.value;
    const card = match ? { id, owner, playedBy: owner } : { id, owner };
    return playCard(boardOfHeld.value, cell, card, boardRules.value);
  };
  /** The result if the user puts the held card on the cell below it. */
  const cardPreview = computed(() =>
    typeof cardTarget.value === 'number' ? resultAt(cardTarget.value) : null,
  );
  const shownPlay = computed(() => cardPreview.value ?? lastPlay.value);
  const shownBoard = computed(() => cardPreview.value?.board ?? board.value);

  const change = (next: Board, play: PlayResult | null = null) =>
    batch(() => {
      history.value = [...history.value, board.value];
      board.value = next;
      lastPlay.value = play;
      isPlayMoving.value = play !== null;
    });

  const cancelCard = () =>
    batch(() => {
      heldCard.value = null;
      isDraggingCard.value = false;
      cardTarget.value = null;
    });

  const liftCard = (card: HeldCard) =>
    batch(() => {
      cancelActive();
      cancelActive = cancelCard;
      isPlayMoving.value = false;
      heldCard.value = card;
      isDraggingCard.value = true;
      selectedCell.value = null;
    });

  /** The card stays held without a drag, and the next selected cell gets it. */
  const parkCard = () =>
    batch(() => {
      isDraggingCard.value = false;
      cardTarget.value = null;
    });

  const holdCard = (card: HeldCard) => {
    const { id, owner, from, slot } = heldCard.value ?? {};
    if (
      id === card.id &&
      owner === card.owner &&
      from === card.from &&
      slot === card.slot
    )
      return cancelCard();
    liftCard(card);
    parkCard();
  };

  const placeCard = (cell: number) =>
    batch(() => {
      const result = resultAt(cell);
      if (result) {
        if (heldCard.value) match?.onPlay(heldCard.value);
        change(result.board, result);
      }
      cancelCard();
    });

  const removeCard = (cell: number) => change(withoutCard(board.value, cell));

  const dropCard = () =>
    batch(() => {
      const target = cardTarget.value;
      const from = heldCard.value?.from ?? null;
      if (typeof target === 'number') placeCard(target);
      else if (match && heldCard.value && target)
        match.onDrop(heldCard.value, target);
      else if (target === 'out' && from !== null) removeCard(from);
      cancelCard();
    });

  const updateCell = (cell: number, update: (entry: Cell) => Cell) =>
    change(
      board.value.map((entry, index) =>
        index === cell ? update(entry) : entry,
      ),
    );

  const changeOwner = (cell: number) =>
    updateCell(cell, ({ card, ...entry }) => ({
      ...entry,
      card: card && { ...card, owner: otherOwner(card.owner) },
    }));

  const setElement = (cell: number, element: Element | undefined) =>
    updateCell(cell, (entry) => ({ ...entry, element }));

  const setBoardRule = (rule: BoardRule, isActive: boolean) =>
    batch(() => {
      const next = new Set(boardRules.value);
      if (isActive) next.add(rule);
      else next.delete(rule);
      boardRules.value = next;
      lastPlay.value = null;
      isPlayMoving.value = false;
    });

  const undo = () =>
    batch(() => {
      board.value = history.value.at(-1) ?? board.value;
      history.value = history.value.slice(0, -1);
      lastPlay.value = null;
      isPlayMoving.value = false;
    });

  const clearBoard = () =>
    batch(() => {
      change(EMPTY_BOARD);
      selectedCell.value = null;
    });

  /** The elements stay for the next match. */
  const clearCards = () =>
    batch(() => {
      cancelCard();
      change(board.value.map(({ element }) => ({ element })));
      history.value = [];
      selectedCell.value = null;
    });

  /** A new board, without the plays before it. */
  const loadBoard = (next: Board) =>
    batch(() => {
      cancelCard();
      change(next);
      history.value = [];
      selectedCell.value = null;
    });

  /** Returns the function that brings the present match back. */
  const keep = () => {
    const [cells, active, plays] = [
      board.value,
      boardRules.value,
      history.value,
    ];
    return () =>
      batch(() => {
        cancelCard();
        change(cells);
        boardRules.value = active;
        history.value = plays;
        selectedCell.value = null;
      });
  };

  const hasElements = computed(() =>
    board.value.some(({ element }) => element !== undefined),
  );
  /** The cards stay on the board. */
  const clearElements = () =>
    batch(() => {
      change(board.value.map(({ element: _, ...entry }) => entry));
      selectedCell.value = null;
    });

  /** Go back to the first board, with the first rules. */
  const restart = () =>
    batch(() => {
      cancelCard();
      board.value = start;
      boardRules.value = new Set(rules);
      rulesOpen.value = false;
      nextOwner.value = 'player';
      history.value = [];
      selectedCell.value = null;
      lastPlay.value = null;
      isPlayMoving.value = false;
    });

  return {
    goal,
    isMatch: match !== undefined,
    hint,
    nextPlays,
    board,
    boardRules,
    rulesOpen,
    nextOwner,
    canUndo,
    heldCard,
    isDraggingCard,
    cardTarget,
    selectedCell,
    isPlayMoving,
    canPlace,
    cardPreview,
    shownPlay,
    shownBoard,
    cancelCard,
    liftCard,
    parkCard,
    holdCard,
    placeCard,
    removeCard,
    dropCard,
    changeOwner,
    setElement,
    setBoardRule,
    undo,
    clearBoard,
    clearCards,
    loadBoard,
    keep,
    hasElements,
    clearElements,
    restart,
  };
};
export type Arena = ReturnType<typeof createArena>;

/** The board of the match simulator, which stays in the browser. */
export const simulator = createArena();
