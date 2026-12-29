import { describe, expect, it } from 'vitest';
import { SITE_TEXTS } from './game-names.mts';
import cardTable from './output/card-players.json' with { type: 'json' };
import { ZONES } from './places.mts';
import {
  PLAYERS,
  QUEEN_CARDS,
  QUEEN_DECK,
  QUEEN_ROUTES,
  siteCards,
} from './site-cards.mts';

const { cards, regions } = siteCards((id) => id);

describe('the card players', () => {
  it('have at least one level, and a region', () => {
    for (const { deck, levels, region, zone } of PLAYERS) {
      expect(levels.length, `${zone} ${deck}`).toBeGreaterThan(0);
      expect(regions[region as number], `${zone} ${deck}`).toBeDefined();
    }
  });

  it('are different in each zone', () => {
    const ids = PLAYERS.map(({ deck, zone }) => `${zone} ${deck}`);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('have a name in the two languages, if the game gives one', () => {
    const [english, spanish] = [
      SITE_TEXTS.en.playerNames,
      SITE_TEXTS.es.playerNames,
    ];
    for (const { name } of PLAYERS)
      if (name) {
        expect(english[name], name).toBeTruthy();
        expect(spanish[name], name).toBeTruthy();
      }
  });

  it.each([
    ['Piet at the pod', 48, 217, [[3150, 4000]]],
    ['the Queen of Cards at the pod', 48, 1, [[4005]]],
    ['Club on the Ragnarok', 210, 133, [[4000]]],
    ['a student at the gate of Galbadia Garden', 111, 10, [[320, 321]]],
    ['Quistis in the bedroom, after a rest in the bed', 73, 202, [[750, 3860]]],
    ['Quistis on the bridge of the Garden', 74, 202, [[750, 3860]]],
    ['Nida', 80, 138, [[498, 525]]],
    ['the Queen of Cards, sent from Esthar', 203, 1, [[1900, 3860]]],
    ['the owner of the hotel in Balamb', 85, 215, [[760, 3860]]],
  ])('are only while their scripts show them: %s', (_, zone, deck, periods) => {
    const found = PLAYERS.find(
      (player) => player.zone === zone && player.deck === deck,
    );
    expect(found?.periods).toEqual(periods);
  });

  it('have a 3D model, except the two that the game does not show', () => {
    const others = PLAYERS.filter(({ model }) => !model);
    expect(others.map(({ deck, zone }) => [zone, deck])).toEqual([
      [67, 43],
      [138, 89],
    ]);
  });

  it.each([
    ['zell', ['d009']],
    ['quistis', ['d018', 'd020']],
    ['edea', ['d041']],
  ])('have the 3D model of a main character: %s', (character, models) => {
    const own = PLAYERS.filter(({ name }) => name === character);
    expect([...new Set(own.map(({ model }) => model))].sort()).toEqual(models);
  });

  it('are in their zones only while these are open', () => {
    for (const { periods, zone } of PLAYERS) {
      const open = ZONES.find(({ id }) => id === zone)?.periods ?? [];
      for (const [from, until = Infinity] of periods)
        expect(
          open.some(
            ([first, last = Infinity]) => from >= first && until <= last,
          ),
        ).toBe(true);
    }
  });
});

describe('the exchanges of the Queen of Cards', () => {
  const QUEEN_FIELD = 336;

  it('are the ones of her scripts', () => {
    const moves = cardTable.moves
      .filter(({ field }) => field === QUEEN_FIELD)
      .map(({ card, deck }) => `${card} ${deck}`);
    expect(new Set(moves)).toEqual(
      new Set(
        QUEEN_CARDS.flatMap(({ needs, card, deck }) => [
          `${needs} ${QUEEN_DECK}`,
          `${card} ${deck}`,
        ]),
      ),
    );
  });

  it('give the cards to players that exist', () => {
    const decks = PLAYERS.map(({ deck }) => deck);
    for (const { deck } of QUEEN_CARDS) expect(decks).toContain(deck);
  });

  it('have a route from each region, and its parts are complete', () => {
    expect(QUEEN_ROUTES).toHaveLength(regions.length);
    for (const route of QUEEN_ROUTES)
      expect(route.reduce((sum, [, eighths]) => sum + eighths, 0)).toBe(8);
  });
});

it('the cards have four numbers from 1 to 10', () => {
  expect(cards).toHaveLength(110);
  for (const { values } of cards) {
    expect(values).toHaveLength(4);
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(10);
    }
  }
});
