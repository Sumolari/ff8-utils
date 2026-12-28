import { describe, expect, it } from 'vitest';
import {
  filterPlayers,
  PLAYERS,
  playersOfZone,
  QUEEN_CARDS,
  uniqueCardOf,
} from './card-players';
import {
  CARDS,
  cardsAt,
  cardsOfPlayer,
  isUnique,
  kindOfLevel,
  levelOfCard,
  ownersOf,
  usersOf,
} from './cards';
import { SOURCES_OF_CARDS } from './cards.build';

const LAST_STORY = 4200;
const [IFRIT, MINIMOG, PUPU] = [84, 80, 47];

describe('cards', () => {
  it('have 11 of each level', () => {
    expect(levelOfCard(0)).toBe(1);
    expect(levelOfCard(10)).toBe(1);
    expect(levelOfCard(11)).toBe(2);
    expect(levelOfCard(109)).toBe(10);
    expect([5, 6, 8, 10].map(kindOfLevel)).toEqual([
      'monster',
      'boss',
      'guardianForce',
      'character',
    ]);
  });

  it('all have a source', () => {
    expect(CARDS.filter(({ id }) => !SOURCES_OF_CARDS[id].length)).toEqual([]);
  });

  it('have players that use them, or only owners if they are unique', () => {
    expect(usersOf(0).length).toBeGreaterThan(0);
    expect(usersOf(IFRIT)).toEqual([]);
    expect(ownersOf(MINIMOG)).toHaveLength(1);
    expect(usersOf(PUPU)).toEqual([]);
  });

  it('are more at the end of the story than at the start', () => {
    expect(cardsAt(0).size).toBeLessThan(cardsAt(LAST_STORY).size);
    expect(cardsAt(0).size).toBeGreaterThan(0);
  });
});

describe('card players', () => {
  it('have only cards of their levels, and never the unique ones', () => {
    for (const player of PLAYERS)
      for (const { id } of cardsOfPlayer(player)) {
        expect(player.levels).toContain(levelOfCard(id));
        expect(isUnique(id)).toBe(false);
      }
  });

  it('have a number only without a name, if their zone has more', () => {
    for (const { name, numberInZone, zone } of PLAYERS) {
      const unnamed = playersOfZone(zone).filter((other) => !other.name);
      expect(numberInZone !== undefined).toBe(!name && unnamed.length > 1);
    }
  });

  it('have filters', () => {
    expect(filterPlayers('all', 0)).toHaveLength(PLAYERS.length);
    for (const player of filterPlayers('unique', 0))
      expect(isUnique(uniqueCardOf(player) as number)).toBe(true);
    expect(filterPlayers('available', 0).length).toBeLessThan(PLAYERS.length);
  });

  it('get the cards of the Queen of Cards', () => {
    for (const { card } of QUEEN_CARDS)
      expect(ownersOf(card).length).toBeGreaterThan(0);
  });
});
