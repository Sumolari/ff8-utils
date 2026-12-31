import cardsJson from '@/data/cards.json';
import type { Position } from './draw-points';
import { ofEdition } from './edition';
import { type Period, stateAt } from './story';
import type { Zone } from './zones';

const data = ofEdition('cards', cardsJson);

export interface CardPlayer {
  /** Its place in the data, from 1. Links use it, because a place can be a spoiler. */
  number: number;
  /** Its place in the list of players without a name of the zone, if the zone has more than one. */
  numberInZone?: number;
  /** The game keeps the cards that the player wins in a deck. Several players can have the same one. */
  deck: number;
  zone: Zone['id'];
  scene: string;
  mark?: Position;
  /** The key of its name, if the game gives one. */
  name?: string;
  /** Its 3D model. Two players have none, because the game does not show them. */
  model?: string;
  region: number;
  /** The player always uses these rules, and not the ones of the region. */
  rules?: CardRule[];
  /** The levels of the cards that the player can use. */
  levels: number[];
  /** Some players do not always play in the same way. */
  difficulties: number[];
  /** The player always sees the cards of the opponent. */
  isCheater?: boolean;
  /** How the player thinks: `search` and `strategy` of `card-ai.json`. Some players have several. */
  profiles: [search: number, strategy: number][];
  /** The unique card that the player has. */
  card?: number;
  /** How often the player uses the unique card, in percent: the smallest and the largest value. */
  chance: [smallest: number, largest: number];
  periods: Period[];
}

/** If the Queen of Cards wins the first card, a player gets the second one. */
export interface QueenCard {
  needs: number;
  card: number;
  deck: number;
}
export const CARD_AI = data.ai;
export const QUEEN_CARDS: QueenCard[] = data.queen.cards;

type PlayerData = Omit<CardPlayer, 'number' | 'numberInZone'>;
const PLAYER_DATA = data.players as unknown as PlayerData[];
/** The models in the order of their thumbnails. */
export const PLAYER_MODELS: string[] = data.models;

const UNNAMED = Map.groupBy(
  PLAYER_DATA.filter(({ name }) => !name),
  ({ zone }) => zone,
);
export const PLAYERS = PLAYER_DATA.map((player, index): CardPlayer => {
  const others = player.name ? [] : (UNNAMED.get(player.zone) ?? []);
  return {
    ...player,
    number: index + 1,
    ...(others.length > 1 && { numberInZone: others.indexOf(player) + 1 }),
  };
});
export const isPlayer = (number: number) => Boolean(PLAYERS[number - 1]);
export const playerOf = (number: number) => PLAYERS[number - 1];
export const playersOfZone = (zone: number) =>
  PLAYERS.filter((player) => player.zone === zone);
export const stateOfPlayer = ({ periods }: CardPlayer, story: number) =>
  stateAt(periods, story);

/** The card that only this player can use, now or after the quest of the Queen of Cards. */
export const queenCardOf = ({ deck }: CardPlayer) =>
  QUEEN_CARDS.find((entry) => entry.deck === deck);
export const uniqueCardOf = (player: CardPlayer) =>
  player.card ?? queenCardOf(player)?.card;

export const CARD_RULES = [
  'open',
  'same',
  'plus',
  'random',
  'suddenDeath',
  'sameWall',
  'elemental',
] as const;
export type CardRule = (typeof CARD_RULES)[number];
export const rulesOf = ({ region, rules }: CardPlayer) =>
  rules ?? (data.regions[region].rules as CardRule[]);

export const PLAYER_FILTERS = ['all', 'unique', 'available'] as const;
export type PlayerFilter = (typeof PLAYER_FILTERS)[number];
export const filterPlayers = (filter: PlayerFilter, story: number) =>
  PLAYERS.filter((player) => {
    if (filter === 'unique') return uniqueCardOf(player) !== undefined;
    return filter === 'all' || stateOfPlayer(player, story) === 'now';
  });
