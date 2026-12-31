import storyJson from '@/data/story.json';
import { ofEdition } from './edition';

const data = ofEdition('story', storyJson);

export const ALL_CHARACTERS = [
  'squall',
  'quistis',
  'zell',
  'selphie',
  'rinoa',
  'irvine',
  'seifer',
  'edea',
] as const;
export type Character = (typeof ALL_CHARACTERS)[number];

/** The members that can be together in a battle, from a value of the story. */
export interface Party {
  from: number;
  members: Character[];
}

/** The last one is the end of the game. */
export const DISCS = ['1', '2', '3', '4'] as const;
export type DiscNumber = (typeof DISCS)[number];
export const PARTY_SIZE = 3;

/** The first point of each disc is its start. The others add an enemy. */
export const STORY_POINTS: Record<DiscNumber, number[]> = data.points;
/** A party without members has no battles. */
const PARTIES = data.parties as Party[];

export const ALL_POINTS = DISCS.flatMap((disc) => STORY_POINTS[disc]);

export const isStoryPoint = (value: unknown): value is number =>
  ALL_POINTS.includes(value as number);

export const nextPoint = (story: number) =>
  ALL_POINTS.find((point) => point > story) ?? Number.POSITIVE_INFINITY;

/** The place of a story value in the full story, from 0 to 1. */
export const progressAt = (story: number) => {
  const { timeline } = data;
  const index = timeline.findIndex((value) => value >= story);
  return (index < 0 ? timeline.length : index) / timeline.length;
};
export const timelineLength = () => data.timeline.length;

/** A part of the story. It ends immediately before the second value, or at the end of the game. */
export type Period = [from: number, until?: number];
export type StoryState = 'now' | 'later' | 'gone';

/** If the player can find something between the story point and the next one. */
export const stateAt = (periods: Period[], story: number): StoryState => {
  const next = nextPoint(story);
  const isNow = periods.some(
    ([from, until = Infinity]) => from < next && until > story,
  );
  if (isNow) return 'now';
  return periods.some(([from]) => from >= next) || !periods.length
    ? 'later'
    : 'gone';
};

/** Periods without the breaks in which the story has no event. */
export const joinedPeriods = (periods: Period[]): Period[] => {
  const joined: Period[] = [];
  for (const [from, until] of periods.toSorted((a, b) => a[0] - b[0])) {
    const last = joined.at(-1);
    const isOpen = last && last[1] === undefined;
    if (isOpen) continue;
    if (last && progressAt(from) <= progressAt(last[1] as number))
      last[1] = until && Math.max(until, last[1] as number);
    else joined.push([from, until]);
  }
  return joined;
};

export type NowPlace = 'before' | 'first' | 'inside' | 'last';
/** Where a point of the story is, in relation to some periods. After all of them, it is before a missing one. */
export const placeOfNow = (
  periods: Period[],
  story: number,
): { place: NowPlace; index: number } => {
  for (const [index, [from, until = Infinity]] of periods.entries()) {
    if (from === story) return { place: 'first', index };
    if (until === story) return { place: 'last', index };
    const isInLastPart = until === Infinity && story === LAST_POINT;
    if (from < story && story < until) return { place: 'inside', index };
    if (isInLastPart) return { place: 'inside', index };
    if (story < from) return { place: 'before', index };
  }
  return { place: 'before', index: periods.length };
};

interface BattleStory {
  /** The point of the story with the battle. */
  point: number;
  /** The player can find the battle from that point, and not only at it. */
  isOpen: boolean;
}

/** When a battle of the scripts occurs. */
export const storyOfBattle = (battle: number): BattleStory | undefined => {
  const found = (
    data.battles as Record<string, { from: number; isOpen?: boolean }>
  )[battle];
  if (!found) return undefined;
  const { from, isOpen = false } = found;
  const point = ALL_POINTS.findLast((story) => story <= from) ?? 0;
  return { point, isOpen };
};

/** If the character joins the party after a point of the story. */
export const isCharacterLater = (name: Character, story: number) => {
  const first = PARTIES.find(({ members }) => members.includes(name));
  return first !== undefined && first.from >= nextPoint(story);
};

export const discOf = (story: number): DiscNumber =>
  DISCS.findLast((disc) => STORY_POINTS[disc][0] <= story) ?? '1';

/** The first and the last disc of some periods. */
export const discsOf = (periods: Period[]): [DiscNumber, DiscNumber] => {
  const last = periods.at(-1)?.[1];
  return [
    discOf(periods[0]?.[0] ?? 0),
    last === undefined ? '4' : discOf(last - 1),
  ];
};

export const isDiscStart = (story: number) =>
  STORY_POINTS[discOf(story)][0] === story;

/** The different parties between a point and the next one, in the order of the story. */
export const partiesAt = (story: number): Party[] => {
  const next = nextPoint(story);
  const first = PARTIES.findLast(({ from }) => from <= story) ?? PARTIES[0];
  const later = PARTIES.filter(({ from }) => from > story && from < next);
  const found = [{ ...first, from: story }, ...later].filter(
    ({ members }) => members.length,
  );
  const teams = found.map(({ members }) => members.join());
  return found.filter((_, i) => teams.indexOf(teams[i]) === i);
};

/** A story value that has a name, or that starts a disc. */
export const isEvent = (value: unknown): value is number =>
  isStoryPoint(value) || PARTIES.some(({ from }) => from === value);

/** The player can find all the content of the site before the last battle. */
export const LAST_POINT = Math.max(...STORY_POINTS[4]);

export const startOf = (periods: Period[] = []) =>
  Math.min(...periods.map(([from]) => from));
