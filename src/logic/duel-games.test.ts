import { expect, it } from 'vitest';
import { createRandomMatch } from '@/test/random-match';
import { playGame } from '@/test/reference-game';
import { gamesOf } from './duel-games';
import { randomFrom } from './solver';
import { createHands } from './solver-hands';

const MATCHES = 60;
const GAMES = 4;

it('plays the same matches as the reference', () => {
  const random = randomFrom(3);
  const results: boolean[] = [];
  for (let index = 0; index < MATCHES; index++) {
    const { duel, first, match } = createRandomMatch(random, 3 + (index % 5));
    const games = gamesOf(match, duel);
    games.setFirst(first);
    const choices = new Map();
    for (const group of createHands(match))
      for (let game = 0; game < GAMES; game++) {
        const { hand } = group.at(game, random);
        const seed = random() * 2 ** 32;
        const isWon = games.play(hand, seed);
        const expected = playGame(
          match,
          choices,
          first,
          hand,
          randomFrom(seed),
        );
        expect(isWon, JSON.stringify({ match, first, hand, seed })).toBe(
          expected,
        );
        results.push(isWon);
      }
  }
  expect(new Set(results).size).toBe(2);
});
