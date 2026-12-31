import cardsJson from '@/data/cards.json';
import {
  type CardPlayer,
  PLAYERS,
  QUEEN_CARDS,
  type QueenCard,
} from './card-players';
import { ofEdition } from './edition';
import { STORY_POINTS } from './story';

const data = ofEdition('cards', cardsJson);

export interface QuestStep extends QueenCard {
  /** The first point of the story at which the user can have the card and also go to Dollet. */
  story: number;
}

const STEP_STORIES = [315, 315, 750, 3150, 3150];
/** The game makes the exchanges only in this order. */
export const QUEST_STEPS = QUEEN_CARDS.map(
  (exchange, index): QuestStep => ({ ...exchange, story: STEP_STORIES[index] }),
);
/** Dollet closes when the last disc starts. */
export const QUEST_END = STORY_POINTS[4][0];

const QUEEN_DECK = 1;
const QUEENS = PLAYERS.filter(({ deck }) => deck === QUEEN_DECK);
/** The Queen on the last disc. She does not travel then, and she uses her own rules. */
export const LAST_QUEEN = QUEENS.find(({ rules }) => rules) as CardPlayer;
const queenIn = (region: number) =>
  QUEENS.find(
    (queen) => queen.region === region && queen !== LAST_QUEEN,
  ) as CardPlayer;

export interface QueenRoute {
  from: CardPlayer;
  /** The most probable destination is the first one. */
  to: { queen: CardPlayer; percent: number }[];
}

const EIGHTH = 12.5;
export const QUEEN_ROUTES = (data.queen.routes as [number, number][][]).map(
  (route, region): QueenRoute => ({
    from: queenIn(region),
    to: route.map(([next, eighths]) => ({
      queen: queenIn(next),
      percent: eighths * EIGHTH,
    })),
  }),
);

const playersWithDeck = (deck: number) =>
  PLAYERS.filter((player) => player.deck === deck);
/** The son of the painter, who gets the cards that the Queen wins. */
export const [PAINTER_SON] = playersWithDeck(data.queen.deck);

/** General Caraway makes a similar exchange. */
export const RINOA_EXCHANGE = {
  needs: 84,
  card: 106,
  winners: playersWithDeck(229),
  /** The general gives them the card that he wins. */
  keepers: playersWithDeck(121),
};

const [QUISTIS, XU, JOKER] = [202, 211, 213];
const LAST_DISC = STORY_POINTS[4][1];
/** The members of the card club that the user can find on the Ragnarok on the last disc. */
export const LAST_CLUB = [QUISTIS, XU, JOKER].flatMap((deck) =>
  playersWithDeck(deck).filter(({ periods }) => periods[0][0] === LAST_DISC),
);

const [GENERAL] = RINOA_EXCHANGE.winners;
const [MARTINE] = RINOA_EXCHANGE.keepers;
const DOLLET = 93;
/** The players and the zones that the texts name. A text has them as `[words](name)`. */
export const QUEST_LINKS: Record<
  string,
  { player: number } | { zone: number }
> = {
  queen: { player: QUEEN_ROUTES[0].from.number },
  lastQueen: { player: LAST_QUEEN.number },
  son: { player: PAINTER_SON.number },
  general: { player: GENERAL.number },
  martine: { player: MARTINE.number },
  balamb: { zone: QUEEN_ROUTES[0].from.zone },
  dollet: { zone: DOLLET },
  house: { zone: PAINTER_SON.zone },
};
