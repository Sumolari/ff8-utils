// See integrations/build-time.ts.
import {
  CARD_SOURCES,
  CARDS,
  type Card,
  type CardSource,
  giftsOfCard,
  ownersOf,
  usersOf,
} from './cards';

const hasSource: Record<CardSource, (card: Card) => boolean> = {
  change: ({ change }) => change.length > 0,
  drop: ({ drop }) => drop.length > 0,
  play: ({ id }) => ownersOf(id).length + usersOf(id).length > 0,
  gift: ({ given, id }) => Boolean(given) || giftsOfCard(id).length > 0,
};
/** The ways to get each card. The index is the number of the card. */
export const SOURCES_OF_CARDS = CARDS.map((card) =>
  CARD_SOURCES.filter((source) => hasSource[source](card)),
);
