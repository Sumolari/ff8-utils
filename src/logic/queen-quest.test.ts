import { describe, expect, it } from 'vitest';
import { PLAYERS, stateOfPlayer } from './card-players';
import { CARDS, cardOf, cardsAt, isUnique, ownersOf } from './cards';
import {
  LAST_CLUB,
  LAST_QUEEN,
  PAINTER_SON,
  QUEEN_ROUTES,
  QUEST_END,
  QUEST_STEPS,
  RINOA_EXCHANGE,
} from './queen-quest';

describe('the quest of the Queen of Cards', () => {
  it('has steps that are possible at their point of the story', () => {
    for (const { needs, story } of QUEST_STEPS) {
      expect(cardsAt(story)).toContain(needs);
      expect(stateOfPlayer(PAINTER_SON, story)).toBe('now');
    }
    expect(stateOfPlayer(PAINTER_SON, QUEST_END)).toBe('gone');
  });

  it('follows the story', () => {
    const stories = QUEST_STEPS.map(({ story }) => story);
    expect(stories).toEqual(stories.toSorted((a, b) => a - b));
  });

  it('gives each new card to a player', () => {
    for (const { card } of QUEST_STEPS)
      expect(ownersOf(card).length).toBeGreaterThan(0);
  });

  it('has cards that the players always prefer to the ones of the levels 1 to 7', () => {
    const strongest = Math.max(
      ...CARDS.filter(({ id }) => !isUnique(id)).map(({ power }) => power),
    );
    for (const { needs } of [...QUEST_STEPS, RINOA_EXCHANGE])
      expect(cardOf(needs).power).toBeGreaterThan(strongest);
  });

  it('has the eight places of the Queen, and the last one', () => {
    const queens = PLAYERS.filter(({ deck }) => deck === LAST_QUEEN.deck);
    const places = [...QUEEN_ROUTES.map(({ from }) => from), LAST_QUEEN];
    expect(new Set(places)).toEqual(new Set(queens));
    for (const { to } of QUEEN_ROUTES)
      expect(to.reduce((sum, { percent }) => sum + percent, 0)).toBe(100);
  });

  it('has the general, the next owner of his card and three members of the club', () => {
    expect(RINOA_EXCHANGE.winners.map(({ name }) => name)).toEqual([
      'general-calway',
    ]);
    expect(RINOA_EXCHANGE.keepers.map(({ name }) => name)).toEqual([
      'dodonner',
    ]);
    expect(LAST_CLUB.map(({ name }) => name)).toEqual([
      'quistis',
      'shu',
      'joker',
    ]);
  });
});
