import data from '@/data/cards.json';
import type { Element } from '@/models/element';
import {
  type CardPlayer,
  PLAYERS,
  QUEEN_CARDS,
  stateOfPlayer,
  uniqueCardOf,
} from './card-players';
import { type EnemyName, isPresent } from './enemies';
import { GIFTS } from './items';
import { stateAt } from './story';

export interface Card {
  id: number;
  /** The numbers of the four sides: top, left, right and bottom. */
  values: [top: number, left: number, right: number, bottom: number];
  element?: Element;
  /** The strength for the players that prefer strong cards. */
  power: number;
  /** The enemies that change into the card. */
  change: EnemyName[];
  drop: EnemyName[];
  /** The enemies that give the card without a battle. */
  given?: EnemyName[];
}

export const CARDS = (data.cards as unknown as Omit<Card, 'id'>[]).map(
  (card, id): Card => ({ ...card, id }),
);
export const isCard = (id: number) => Boolean(CARDS[id]);
export const cardOf = (id: number) => CARDS[id];

const CARDS_IN_LEVEL = 11;
const FIRST_UNIQUE_LEVEL = 8;
export const levelOfCard = (id: number) => Math.floor(id / CARDS_IN_LEVEL) + 1;
export const CARD_LEVELS = [...Map.groupBy(CARDS, ({ id }) => levelOfCard(id))];
/** The levels of the cards that the players choose at random. */
export const RANDOM_LEVELS = [1, 2, 3, 4, 5, 6, 7];

export type CardKind = 'monster' | 'boss' | 'guardianForce' | 'character';
export const kindOfLevel = (level: number): CardKind => {
  if (level < 6) return 'monster';
  if (level < FIRST_UNIQUE_LEVEL) return 'boss';
  return level < 10 ? 'guardianForce' : 'character';
};
export const totalOf = ({ values }: Card) => values.reduce((a, b) => a + b, 0);

/** No player uses this card, although it does not have a high level. */
const PUPU = 47;
export const isUnique = (id: number) =>
  id === PUPU || levelOfCard(id) >= FIRST_UNIQUE_LEVEL;

/** The players that can have a unique card. */
export const ownersOf = (id: number) =>
  PLAYERS.filter((player) => uniqueCardOf(player) === id);
export const queenCard = (id: number) =>
  QUEEN_CARDS.find(({ card }) => card === id);
/** The players that can use a card that is not unique. */
export const usersOf = (id: number) =>
  isUnique(id)
    ? []
    : PLAYERS.filter(({ levels }) => levels.includes(levelOfCard(id)));
/** All the cards that a player can choose at random. */
export const cardsOfPlayer = ({ levels }: CardPlayer) =>
  CARDS.filter(({ id }) => levels.includes(levelOfCard(id)) && id !== PUPU);

export const giftsOfCard = (id: number) =>
  GIFTS.flatMap((gift) => {
    const entry = gift.cards?.find(({ card }) => card === id);
    return entry ? [{ gift, entry, periods: gift.periods }] : [];
  });

/** The order of the icons in the list. */
export const CARD_SOURCES = ['change', 'drop', 'play', 'gift'] as const;
export type CardSource = (typeof CARD_SOURCES)[number];
const hasSource: Record<CardSource, (card: Card) => boolean> = {
  change: ({ change }) => change.length > 0,
  drop: ({ drop }) => drop.length > 0,
  play: ({ id }) => ownersOf(id).length + usersOf(id).length > 0,
  gift: ({ given, id }) => Boolean(given) || giftsOfCard(id).length > 0,
};
const SOURCES = CARDS.map((card) =>
  CARD_SOURCES.filter((source) => hasSource[source](card)),
);
export const sourcesOfCard = (id: number) => SOURCES[id];

/** The cards that the player can get. */
export const cardsAt = (story: number) => {
  const isHere = (enemy: EnemyName) =>
    isPresent(enemy, { story, average: null });
  const players = PLAYERS.filter(
    (player) => stateOfPlayer(player, story) === 'now',
  );
  const levels = new Set(players.flatMap((player) => player.levels));
  const found = new Set([
    ...CARDS.filter(
      ({ id, change, drop, given = [] }) =>
        [...change, ...drop, ...given].some(isHere) ||
        (!isUnique(id) && levels.has(levelOfCard(id))),
    ).map(({ id }) => id),
    ...players.flatMap(({ card }) => card ?? []),
    ...GIFTS.filter(({ periods }) => stateAt(periods, story) === 'now').flatMap(
      ({ cards = [] }) => cards.map(({ card }) => card),
    ),
  ]);
  // One of these cards can be necessary for the next one.
  for (const { needs, card, deck } of QUEEN_CARDS)
    if (found.has(needs) && players.some((player) => player.deck === deck))
      found.add(card);
  return found;
};

export const CARD_VIEWS = ['table', 'album'] as const;
export type CardView = (typeof CARD_VIEWS)[number];
export const isCardView = (value: unknown): value is CardView =>
  CARD_VIEWS.includes(value as CardView);
