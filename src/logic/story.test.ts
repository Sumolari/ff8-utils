import { describe, expect, it } from 'vitest';
import { MESSAGES } from '@/i18n/messages';
import { LANGUAGES } from '@/i18n/routes';
import { ALL_ENEMIES, isAvailable } from './enemies';
import {
  DISCS,
  discOf,
  isDiscStart,
  isStoryPoint,
  ALL_POINTS as POINTS,
  partiesAt,
  STORY_POINTS,
  storyOfBattle,
} from './story';

const enemiesAt = (story: number) =>
  ALL_ENEMIES.filter((enemy) => isAvailable(enemy, { story, average: null }));

describe('story points', () => {
  it('are in order and in the correct disc', () => {
    expect(POINTS).toEqual(POINTS.toSorted((a, b) => a - b));
    for (const disc of DISCS)
      for (const story of STORY_POINTS[disc]) expect(discOf(story)).toBe(disc);
    expect(isStoryPoint(24)).toBe(true);
    expect(isStoryPoint(25)).toBe(false);
  });

  it('add an enemy in relation to the point before', () => {
    const useless = POINTS.filter(
      (story, i) =>
        !isDiscStart(story) &&
        enemiesAt(story).length === enemiesAt(POINTS[i - 1]).length,
    );
    expect(useless).toEqual([]);
  });

  it.each(LANGUAGES)('have a name in %s', (language) => {
    for (const story of POINTS.filter((point) => !isDiscStart(point)))
      expect(MESSAGES[language].events).toHaveProperty(String(story));
  });
});

describe('parties', () => {
  const teamsAt = (story: number) =>
    partiesAt(story).map(({ from, members }) => [from, members.join(' ')]);

  it('has one party for each team between a point and the next one', () => {
    expect(teamsAt(92)).toEqual([
      [92, 'squall zell seifer'],
      [100, 'squall zell'],
      [110, 'squall zell selphie'],
    ]);
    expect(teamsAt(385)).toEqual([
      [385, 'squall irvine'],
      [388, 'quistis zell selphie'],
    ]);
    expect(teamsAt(3007)).toEqual([[3007, 'squall rinoa']]);
  });

  it('ignores the parts without battles and the equal teams', () => {
    expect(teamsAt(395)).toEqual([[421, 'zell']]);
    expect(teamsAt(541)).toEqual([
      [541, 'squall quistis zell rinoa irvine'],
      [575, 'squall'],
    ]);
  });

  it.each(LANGUAGES)('all have members and a name in %s', (language) => {
    for (const story of POINTS) {
      expect(partiesAt(story)).not.toEqual([]);
      for (const { from } of partiesAt(story))
        if (!isDiscStart(from))
          expect(MESSAGES[language].events).toHaveProperty(String(from));
    }
  });
});

describe('the battles of the scripts', () => {
  it.each([
    [62, { point: 170, isOpen: false }],
    [161, { point: 429, isOpen: false }],
    [7, { point: 858, isOpen: false }],
    [236, { point: 750, isOpen: true }],
    [9999, undefined],
  ])('%i has its point of the story', (battle, story) => {
    expect(storyOfBattle(battle)).toEqual(story);
  });

  it('all have a point', async () => {
    const { default: scripts } = await import('@/data/enemy-scripts.json');
    const battles = JSON.stringify(scripts).matchAll(
      /"type":"battle","value":(\d+)/g,
    );
    const numbers = [...battles].map(([, battle]) => Number(battle));
    expect(numbers.length).toBeGreaterThan(0);
    for (const battle of numbers) expect(storyOfBattle(battle)).toBeDefined();
  });
});
