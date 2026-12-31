import pointsJson from '@/data/points.json';
import type { SpellName } from '@/models/spell';
import { ofEdition } from './edition';
import { type Period, type StoryState, stateAt } from './story';

const data = ofEdition('points', pointsJson);

/** A place on a picture, in the pixels of the picture, or on the map of the world. */
export type Position = [x: number, y: number];

export interface PointPicture {
  scene: string;
  /** Without it, the discs do not give the position. */
  mark?: Position;
}
export interface DrawPoint {
  id: number;
  spell: SpellName;
  /** The zone with the point. */
  zone: number;
  periods: Period[];
  refills?: boolean;
  /** The point gives more spells than a usual one. */
  isRich?: boolean;
  /** Only the points of the places: the player needs an ability to see it. */
  isHidden?: boolean;
  /** Only the points of the map: the square with the point. */
  tile?: Position;
  /** Only the points of the places. */
  pictures?: PointPicture[];
}

export const DRAW_POINTS = data as unknown as DrawPoint[];
const BY_ID = new Map(DRAW_POINTS.map((point) => [point.id, point]));

export const isDrawPoint = (id: number) => BY_ID.has(id);
export const drawPoint = (id: number) => BY_ID.get(id) as DrawPoint;

export const pointsOfSpell = (spell: SpellName) =>
  DRAW_POINTS.filter((point) => point.spell === spell);

export const stateOfPoint = ({ periods }: DrawPoint, story: number) =>
  stateAt(periods, story);

/** A draw point gives the spell between the story point and the next one. */
export const hasDrawPoint = (spell: SpellName, story: number) =>
  pointsOfSpell(spell).some((point) => stateOfPoint(point, story) === 'now');

/** The game selects the number of spells at random, between two limits. */
export const amountOf = ({ isRich, tile }: DrawPoint) => {
  if (tile) return isRich ? '2–5' : '1–2';
  return isRich ? '6–15' : '3–8';
};

export type Visibility = 'visible' | 'hidden' | 'invisible';
/** The map of the world never shows its points. */
export const visibilityOf = ({ isHidden, tile }: DrawPoint): Visibility => {
  if (tile) return 'invisible';
  return isHidden ? 'hidden' : 'visible';
};

export const POINT_FILTERS = [
  'all',
  'places',
  'map',
  'hidden',
  'available',
] as const;
export type PointFilter = (typeof POINT_FILTERS)[number];

export const filterPoints = (filter: PointFilter, story: number) =>
  DRAW_POINTS.filter((point) => {
    if (filter === 'places') return !point.tile;
    if (filter === 'map') return point.tile;
    if (filter === 'hidden') return point.isHidden;
    return filter === 'all' || stateOfPoint(point, story) === 'now';
  });

export interface PointGroup {
  points: DrawPoint[];
  state: StoryState;
}

/** The points of a spell with the same place and the same amount are one entry. */
export const groupedPoints = (
  points: DrawPoint[],
  story: number,
): PointGroup[] => {
  const groups = Map.groupBy(points, (point) =>
    [
      point.zone,
      stateOfPoint(point, story),
      visibilityOf(point),
      amountOf(point),
      point.refills,
    ].join(),
  );
  return [...groups.values()].map((own) => ({
    points: own,
    state: stateOfPoint(own[0], story),
  }));
};
