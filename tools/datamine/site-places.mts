// The zones, the draw points and the map of the world, in the form that the site uses.

import { ofEdition } from './editions.mts';
import { type Period, placesOf } from './enemy-places.mts';
import { ENEMY_IDS } from './game-names.mts';
import encountersJson from './output/encounters.json' with { type: 'json' };
import fieldRewardsJson from './output/field-rewards.json' with {
  type: 'json',
};
import sceneTableJson from './output/scenes.json' with { type: 'json' };
import worldJson from './output/world.json' with { type: 'json' };
import worldMapJson from './output/world-map.json' with { type: 'json' };
import {
  DRAW_POINTS,
  type DrawPoint,
  drawPointPeriods,
  FIELDS,
  groundOf,
  mapEntrances,
  ZONES,
  type Zone,
  zoneOfField,
  zoneOfPoint,
} from './places.mts';
import { type Encounter, SPELL_KEYS } from './tables.mts';

const encounters = ofEdition('encounters', encountersJson);
const fieldRewards = ofEdition('field-rewards', fieldRewardsJson);
const sceneTable = ofEdition('scenes', sceneTableJson);
const world = ofEdition('world', worldJson);
const worldMap = ofEdition('world-map', worldMapJson);

interface SceneData {
  width: number;
  height: number;
  points: {
    drawPoint: number;
    mark: { x: number; y: number } | null;
    isHidden: boolean;
  }[];
  exits: { to: number; x: number; y: number }[];
  fields: number[];
}
const SCENES = sceneTable as unknown as Record<string, SceneData>;
const ENCOUNTERS = encounters as unknown as Record<string, Encounter>;

const FIRST_FIELD = 72;
const MAP_TILES = 128;

/**
 * The story changes some fields for a second version, with the letter "a" and almost the same picture.
 * The site shows only the first version.
 */
function firstVersion(name: string): string {
  const [, start, number] = /^(.*?)_?(\d+)a$/.exec(name) ?? [];
  const found = [`${start}_${number}`, `${start}${number}`].find(
    (other) =>
      SCENES[other]?.width === SCENES[name].width &&
      SCENES[other].height === SCENES[name].height,
  );
  return found ?? name;
}
export const sceneOfField = new Map(
  Object.entries(SCENES).flatMap(([name, { fields }]) =>
    fields.map((field) => [field, firstVersion(name)] as const),
  ),
);
const versionsOf = (name: string) =>
  Object.keys(SCENES).filter((other) => firstVersion(other) === name);
const zoneOfScene = ({ fields }: SceneData) =>
  fields.map(zoneOfField).find((zone) => zone !== undefined);

export const PICTURE_FOLDER = 'public/pictures';
/** Two times the largest size in the site. */
export const ZONE_THUMBNAIL = [96, 60];
export const ZONE_COLUMNS = 16;

/** The pictures of the fields that are a part of a zone. */
export const PICTURES = Object.fromEntries(
  Object.entries(SCENES).filter(
    ([name, scene]) =>
      zoneOfScene(scene) !== undefined && firstVersion(name) === name,
  ),
);

const scenesOfZone = ({ fields }: Zone) => [
  ...new Set(fields.map((field) => sceneOfField.get(field) as string)),
];

const pointsOfZone = (zone: Zone) =>
  DRAW_POINTS.filter((point) => zoneOfPoint(point) === zone.id).map(
    ({ id }) => id,
  );

/** The distance between two lines of the same door, in pixels of the picture. */
const SAME_DOOR = 40;

/** The exits to one place have the same letter. An exit without "to" goes to the map of the world. */
function exitsOf(name: string) {
  const exits = versionsOf(name).flatMap((version) => SCENES[version].exits);
  const groups = new Map<
    string,
    { to?: string; zone?: number; marks: Map<string, [number, number]> }
  >();
  for (const { to, x, y } of exits) {
    const isMap = to < FIRST_FIELD;
    const scene = sceneOfField.get(to);
    const zone = zoneOfField(to);
    if (scene === name || (!isMap && (!scene || zone === undefined))) continue;
    const key = isMap ? 'map' : (scene as string);
    const group = groups.get(key) ?? {
      ...(!isMap && { to: scene, zone }),
      marks: new Map(),
    };
    const isNear = [...group.marks.values()].some(
      (mark) => Math.hypot(mark[0] - x, mark[1] - y) < SAME_DOOR,
    );
    if (!isNear) group.marks.set(`${x} ${y}`, [x, y]);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ marks, ...group }) => ({
    ...group,
    marks: [...marks.values()],
  }));
}

const siteScenes = () =>
  Object.fromEntries(
    Object.entries(PICTURES).map(([name, scene]) => [
      name,
      { size: [scene.width, scene.height], exits: exitsOf(name) },
    ]),
  );

/** The enemies of the site in some battles, in the order of the list of enemies. */
const enemiesOf = (battles: number[], nameOf: (id: string) => string) => {
  const found = new Set(
    battles.flatMap((battle) =>
      (ENCOUNTERS[battle]?.enemies ?? [])
        .filter(({ targetable }) => targetable !== 'never')
        .map(({ enemy }) => String(enemy)),
    ),
  );
  return ENEMY_IDS.filter((id) => found.has(id)).map(nameOf);
};

const regionOfCell = new Map(
  worldMap.regions.flatMap(({ id, cells }) =>
    cells.map((cell) => [cell, id] as const),
  ),
);

function battlesOfZone({ cells, fields }: Zone): number[] {
  if (cells) {
    const regions = new Set(cells.map((cell) => regionOfCell.get(cell)));
    return world.encounters
      .filter(({ region }) => regions.has(region))
      .flatMap((entry) => entry.encounters);
  }
  const scripted = fieldRewards.battles.filter(({ field }) =>
    fields.includes(field),
  );
  return [
    ...fields.flatMap((field) => FIELDS[field].randomEncounters),
    ...scripted.flatMap(({ encounter }) => encounter ?? []),
  ];
}

function siteZones(nameOf: (id: string) => string) {
  const positions = new Map(
    mapEntrances().flatMap((entrance) => {
      const at = [entrance.x, entrance.y];
      return [[entrance.area ?? entrance.zone, at] as const];
    }),
  );
  return ZONES.map((zone) => {
    const inZone = <T extends { field: number }>(entries: T[]) =>
      entries.filter(({ field }) => zone.fields.includes(field));
    const items = inZone(fieldRewards.items).map(({ item }) => item);
    return {
      id: zone.id,
      area: zone.area,
      periods: zone.periods,
      ...(zone.cells ? { cells: zone.cells } : { scenes: orderedScenes(zone) }),
      center: zone.center
        ? [zone.center.x, zone.center.y]
        : (positions.get(zone.id) ?? positions.get(zone.area)),
      points: pointsOfZone(zone),
      enemies: enemiesOf(battlesOfZone(zone), nameOf),
      items,
    };
  });
}

/** The other pictures of these zones start with a black area. */
const COVERS: Record<number, string> = { 208: 'rgcock2' };

/** The first picture is the one of the thumbnail, so a picture with a draw point goes first. */
function orderedScenes(zone: Zone): string[] {
  const scenes = scenesOfZone(zone);
  const points = pointsOfZone(zone);
  const hasPoint = (name: string) =>
    name === COVERS[zone.id] ||
    SCENES[name].points.some(({ drawPoint }) => points.includes(drawPoint));
  return [
    ...scenes.filter(hasPoint),
    ...scenes.filter((name) => !hasPoint(name)),
  ];
}

const isHiddenPoint = (id: number) =>
  Object.values(SCENES).some(({ points }) =>
    points.some(({ drawPoint, isHidden }) => drawPoint === id && isHidden),
  );

/** A picture shows the draw point only if the scripts of its field give its position. */
function marksOf(id: number, zone: number | undefined) {
  const { fields } = DRAW_POINTS.find((point) => point.id === id) as DrawPoint;
  const names = new Set(
    fields.map(({ field }) => sceneOfField.get(field) as string),
  );
  return [...names]
    .sort(
      (a, b) =>
        Number(zoneOfScene(SCENES[b]) === zone) -
        Number(zoneOfScene(SCENES[a]) === zone),
    )
    .map((name) => {
      const mark = versionsOf(name)
        .flatMap((version) => SCENES[version].points)
        .find(({ drawPoint }) => drawPoint === id)?.mark;
      return { scene: name, ...(mark && { mark: [mark.x, mark.y] }) };
    });
}

const positionOf = ({ world: place }: DrawPoint) =>
  place && [place.tile % MAP_TILES, Math.floor(place.tile / MAP_TILES)];

const sitePoints = () =>
  DRAW_POINTS.map((point) => {
    const zone = zoneOfPoint(point);
    const tile = positionOf(point);
    return {
      id: point.id,
      spell: SPELL_KEYS[point.spell - 1],
      zone,
      periods: drawPointPeriods(point),
      ...(point.refills && { refills: true }),
      ...(point.highYield && { isRich: true }),
      ...(tile
        ? { tile }
        : {
            pictures: marksOf(point.id, zone),
            ...(isHiddenPoint(point.id) && { isHidden: true }),
          }),
    };
  });

/** The enemies of the regions, with the grounds on which they appear. */
function siteRegions(nameOf: (id: string) => string) {
  const withGrounds = (entries: { ground: number; encounters: number[] }[]) => {
    const grounds: Record<string, string[]> = {};
    for (const { ground, encounters: battles } of entries)
      for (const enemy of enemiesOf(battles, nameOf))
        grounds[enemy] = [
          ...new Set([...(grounds[enemy] ?? []), groundOf(ground)]),
        ];
    return grounds;
  };
  return worldMap.regions.flatMap(({ id, cells, center }) => {
    const own = world.encounters.filter(({ region }) => region === id);
    if (!own.length) return [];
    const later = own.flatMap(({ ground, afterLunarCry }) =>
      afterLunarCry ? [{ ground, encounters: afterLunarCry.encounters }] : [],
    );
    return [
      {
        id,
        cells,
        center: [center.x, center.y],
        enemies: withGrounds(own),
        ...(later.length && { later: withGrounds(later) }),
      },
    ];
  });
}

/** Where the player finds each enemy in random battles. */
export const enemyPlaces = (id: string, enemyPeriods: Period[]) =>
  placesOf(
    Number(id),
    (battle) =>
      (ENCOUNTERS[battle]?.enemies ?? []).some(
        ({ enemy, targetable }) =>
          String(enemy) === id && targetable !== 'never',
      ),
    enemyPeriods,
  );

export const sitePlaces = (nameOf: (id: string) => string) => ({
  zones: siteZones(nameOf),
  points: sitePoints(),
  scenes: siteScenes(),
  regions: siteRegions(nameOf),
  entrances: mapEntrances(),
});

const [cellWidth, cellHeight] = ZONE_THUMBNAIL;
const MAP_SIZE = [2048, 1536];
const SMALLEST_MAP_PART = 200;
/** A part of a wide picture shows more than the full picture. */
const LARGEST_PICTURE_PART = [480, 300];
const SEGMENT = 64;
const SEGMENTS_IN_ROW = 32;

/** The part of a picture that the thumbnail of each zone shows. */
export function zoneThumbnails(): { source: string; from: number[] }[] {
  return ZONES.map((zone) => {
    if (!zone.cells) {
      const [name] = orderedScenes(zone);
      const { width, height } = SCENES[name];
      const fit = Math.min(
        Math.min(width, LARGEST_PICTURE_PART[0]) / cellWidth,
        Math.min(height, LARGEST_PICTURE_PART[1]) / cellHeight,
      );
      return {
        source: name,
        from: centered(width / 2, height / 2, fit * cellWidth, [width, height]),
      };
    }
    const columns = zone.cells.map((cell) => cell % SEGMENTS_IN_ROW);
    const rows = zone.cells.map((cell) => Math.floor(cell / SEGMENTS_IN_ROW));
    const left = Math.min(...columns) * SEGMENT;
    const right = (Math.max(...columns) + 1) * SEGMENT;
    const top = Math.min(...rows) * SEGMENT;
    const bottom = (Math.max(...rows) + 1) * SEGMENT;
    const width = Math.max(
      SMALLEST_MAP_PART,
      right - left,
      ((bottom - top) * cellWidth) / cellHeight,
    );
    return {
      source: 'world-map',
      from: centered((left + right) / 2, (top + bottom) / 2, width, MAP_SIZE),
    };
  });
}

function centered(x: number, y: number, width: number, size: number[]) {
  const height = (width * cellHeight) / cellWidth;
  const inside = (start: number, length: number, limit: number) =>
    Math.round(Math.max(0, Math.min(limit - length, start)));
  return [
    inside(x - width / 2, width, size[0]),
    inside(y - height / 2, height, size[1]),
    Math.round(width),
    Math.round(height),
  ];
}
