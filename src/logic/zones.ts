import map from '@/data/map.json';
import data from '@/data/zones.json';
import {
  DRAW_POINTS,
  type DrawPoint,
  drawPoint,
  isDrawPoint,
  type Position,
} from './draw-points';
import type { EnemyName } from './enemies';
import { type Period, stateAt } from './story';

export const AREAS = [
  'balambGarden',
  'balamb',
  'dollet',
  'timber',
  'galbadia',
  'galbadiaGarden',
  'deling',
  'fishermansHorizon',
  'winhill',
  'trabia',
  'trabiaGarden',
  'shumi',
  'centra',
  'edeaHouse',
  'seedShip',
  'esthar',
  'lunarBase',
  'ragnarok',
  'lunaticPandora',
  'researchCenter',
  'ultimeciaCastle',
  'other',
] as const;
export type Area = (typeof AREAS)[number];

export interface Zone {
  /** The number of the name of the place in the game. */
  id: number;
  area: Area;
  /** Without periods, the discs do not tell when the player can go there. */
  periods: Period[];
  /** The squares of a zone of the map of the world. */
  cells?: number[];
  /** The pictures of a place. */
  scenes?: string[];
  /** The position on the map of the world: the middle of a zone, or the entrance to a place. */
  center?: Position;
  points: number[];
  enemies: EnemyName[];
  items: number[];
  /** The number of card players and of screens with a shop. */
  cards: number;
  shops: number;
}

export interface Exit {
  /** Without them, the exit goes to the map of the world. */
  to?: string;
  zone?: number;
  marks: Position[];
}
export interface Scene {
  size: [width: number, height: number];
  exits: Exit[];
}

export const GROUNDS = [
  'forest',
  'plain',
  'desert',
  'snow',
  'beach',
  'city',
  'rock',
  'slope',
  'track',
] as const;
export type Ground = (typeof GROUNDS)[number];
type EnemyGrounds = Partial<Record<EnemyName, Ground[]>>;
export interface Region {
  id: number;
  cells: number[];
  center: Position;
  enemies: EnemyGrounds;
  /** They replace the usual ones from a point of the story. */
  later?: EnemyGrounds;
}
export interface Entrance {
  x: number;
  y: number;
  zone: number;
  /** Only for the towns, which have several zones. */
  area?: Area;
  period: Period;
  isApproximate?: boolean;
}

export const ZONES = data as unknown as Zone[];
export const SCENES = map.scenes as unknown as Record<string, Scene>;
export const REGIONS = map.regions as unknown as Region[];
export const ENTRANCES = map.entrances as unknown as Entrance[];
/** The event after which other enemies replace the usual ones of some regions. */
export const NEW_ENEMIES_STORY = 3150;
export const CHOCOBO_FOREST = 227;

const BY_ID = new Map(ZONES.map((zone) => [zone.id, zone]));
export const isZone = (id: number) => BY_ID.has(id);
export const zoneOf = (id: number) => BY_ID.get(id) as Zone;

/** The parts of a link such as "point-10", "zone-93" or "zone-93-part-2". Numbers do not reveal a hidden name. */
export const parseEntry = (name: string) => {
  const [, kind, digits, part] =
    /^(point|zone)-(\d+)(?:-part-(\d+))?$/.exec(name) ?? [];
  const id = Number(digits);
  if (kind === 'point' && isDrawPoint(id)) return { kind, id } as const;
  if (kind === 'zone' && isZone(id))
    return { kind, id, scene: zoneOf(id).scenes?.[Number(part) - 1] } as const;
  return undefined;
};

const PERIOD_ENDS = new Set(
  [...ZONES, ...DRAW_POINTS].flatMap(({ periods }) => periods.flat()),
);
/** The story values at which a zone or a draw point opens or closes. */
export const isPeriodEnd = (story: number) => PERIOD_ENDS.has(story);

export const stateOfZone = ({ periods }: Zone, story: number) =>
  stateAt(periods, story);

const zonesOfArea = Map.groupBy(ZONES, ({ area }) => area);
/** The pictures of a zone to which no exit leads from this picture, also through other pictures of the zone. */
export const separateScenes = (zone: number, from: string): string[] => {
  const { scenes = [] } = zoneOf(zone);
  const found = new Set([from]);
  for (const scene of found)
    for (const { to } of SCENES[scene].exits)
      if (to && scenes.includes(to)) found.add(to);
  return scenes.filter((scene) => !found.has(scene));
};

/** An exit goes to the map, to another picture of the same zone or to another zone. */
export const targetOf = ({ to, zone: next }: Exit, zone: number) => {
  if (!to || next === undefined) return { kind: 'map' } as const;
  if (zoneOf(zone).scenes?.includes(to))
    return { kind: 'part', scene: to, zone } as const;
  return { kind: 'zone', scene: to, zone: next } as const;
};

export const isAreaLater = (area: Area, story: number) =>
  (zonesOfArea.get(area) ?? []).every(
    (zone) => stateOfZone(zone, story) === 'later',
  );

export const pointsOfZone = ({ points }: Zone) => points.map(drawPoint);

/** The enemies of a region, at a point of the story and after it. */
export const enemiesOfRegion = ({ enemies, later }: Region, story: number) => {
  if (!later) return { now: enemies };
  if (stateAt([[NEW_ENEMIES_STORY]], story) !== 'now')
    return { now: enemies, later };
  // The enemies of the rock stay.
  const now = { ...later };
  for (const [enemy, grounds] of Object.entries(enemies) as [
    EnemyName,
    Ground[],
  ][])
    if (grounds.includes('rock'))
      now[enemy] = [...new Set<Ground>(['rock', ...(now[enemy] ?? [])])];
  return { now };
};

/** The groups of a list, in the order of the areas. */
export const byArea = <T>(entries: T[], areaOf: (entry: T) => Area) => {
  const groups = Map.groupBy(entries, areaOf);
  return AREAS.flatMap((area) => {
    const own = groups.get(area);
    return own ? [{ area, entries: own }] : [];
  });
};

export const areaOfPoint = ({ zone }: DrawPoint) => zoneOf(zone).area;

/** The image with the thumbnails of the zones. */
export const ZONE_COLUMNS = 16;
export const zoneCell = (id: number) => {
  const index = ZONES.findIndex((zone) => zone.id === id);
  return {
    column: index % ZONE_COLUMNS,
    row: Math.floor(index / ZONE_COLUMNS),
  };
};

export const ZONE_FILTERS = ['all', 'map', 'places'] as const;
export type ZoneFilter = (typeof ZONE_FILTERS)[number];
export const filterZones = (filter: ZoneFilter) =>
  ZONES.filter(
    ({ cells }) => filter === 'all' || !cells === (filter !== 'map'),
  );

export const ZONE_COLUMN_NAMES = [
  'points',
  'enemies',
  'items',
  'cards',
  'shops',
] as const;
export type ZoneColumn = (typeof ZONE_COLUMN_NAMES)[number];
export const zoneCount = (zone: Zone, column: ZoneColumn) => {
  const value = zone[column];
  return typeof value === 'number' ? value : value.length;
};
