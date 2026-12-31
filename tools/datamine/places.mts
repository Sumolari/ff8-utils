// The zones of the game: their area, the parts of the story in which the player can go there, and their contents.
import { DISC_STORY } from './access.mts';
import {
  at,
  DISC_3,
  DISC_4,
  DRAW_POINT_RULES,
  fieldStart,
  GALBADIA,
  GARDEN,
  LUNAR_CRY,
  PRISON_END,
  type Rule,
  regionStart,
  START,
} from './availability.mts';
import { ofEdition } from './editions.mts';
import drawPointTableJson from './output/draw-points.json' with {
  type: 'json',
};
import fieldTableJson from './output/fields.json' with { type: 'json' };
import names from './output/names/es.json' with { type: 'json' };
import timelineJson from './output/timeline.json' with { type: 'json' };
import worldJson from './output/world.json' with { type: 'json' };
import worldMapJson from './output/world-map.json' with { type: 'json' };

const drawPointTable = ofEdition('draw-points', drawPointTableJson);
const fieldTable = ofEdition('fields', fieldTableJson);
const timeline = ofEdition('timeline', timelineJson);
const world = ofEdition('world', worldJson);
const worldMap = ofEdition('world-map', worldMapJson);

export type StoryPeriod = [from: number, until?: number];

export interface Field {
  name: string;
  discs: number[];
  places: number[];
  story: [number, number][] | null;
  randomEncounters: number[];
  /** The first and the last story values with random battles. */
  randomStory?: [number, number][];
  /** A variable of the Garden also turns the random battles on or off. */
  usesGardenBattles?: true;
}
export const FIELDS = fieldTable as unknown as Record<string, Field>;

export interface DrawPoint {
  spell: number;
  refills: boolean;
  highYield: boolean;
  world: { tile: number; region: number; place: number } | null;
  fields: { field: number }[];
}
export const DRAW_POINTS = Object.entries(
  drawPointTable as unknown as Record<string, DrawPoint>,
)
  .filter(([, point]) => point.world || point.fields.length)
  .map(([id, point]) => ({ id: Number(id), ...point }));

/** The first and the last ID of the places of each area. The first areas are the ones that the story visits first. */
const AREAS: Record<string, (number | [first: number, last: number])[]> = {
  balambGarden: [[64, 82]],
  balamb: [[1, 4], [83, 88], 92],
  dollet: [
    [11, 14],
    [93, 100],
  ],
  timber: [[5, 10], 17, [101, 110]],
  galbadia: [15, 16, 18, [20, 23], [135, 137], 145],
  galbadiaGarden: [[111, 125]],
  deling: [[126, 134]],
  fishermansHorizon: [[146, 155]],
  winhill: [24, 25, [138, 144]],
  trabia: [[26, 37], 204],
  trabiaGarden: [[190, 195]],
  shumi: [[196, 203]],
  centra: [[54, 58], [60, 63], 182, 189],
  edeaHouse: [[183, 188]],
  seedShip: [[205, 207]],
  esthar: [[38, 50], 52, 53, 59, [156, 180]],
  lunarBase: [[219, 226]],
  ragnarok: [[208, 214]],
  lunaticPandora: [181],
  researchCenter: [[215, 218]],
  ultimeciaCastle: [[228, 248]],
  other: [19, 51, 89, 90, 91, 227, 249, 250],
};
export const AREA_NAMES = Object.keys(AREAS);

export function areaOf(place: number): string {
  const found = AREA_NAMES.find((area) =>
    AREAS[area].some((entry) =>
      Array.isArray(entry)
        ? place >= entry[0] && place <= entry[1]
        : place === entry,
    ),
  );
  if (!found) throw new Error(`The place ${place} has no area`);
  return found;
}

/**
 * The scripts of these fields do not give the name of their place, and the game keeps the previous one.
 * The names come from the fields next to them. A field that is not here has no zone.
 */
const UNNAMED_FIELDS: { fields: RegExp; place: number }[] = [
  { fields: /^bdenter1$/, place: 92 },
  { fields: /^bggate_[24]$/, place: 65 },
  { fields: /^bghall_[78]$/, place: 70 },
  { fields: /^bghoke_3$/, place: 71 },
  { fields: /^bgmon_/, place: 78 },
  { fields: /^bgpaty_1$/, place: 76 },
  { fields: /^bgroom_4$/, place: 66 },
  { fields: /^bgryo1_/, place: 72 },
  { fields: /^glclub/, place: 131 },
  { fields: /^ggview2$/, place: 111 },
  { fields: /^tiagit5$/, place: 103 },
  { fields: /^titown8$/, place: 101 },
  { fields: /^gp/, place: 135 },
  { fields: /^gdsand/, place: 136 },
  { fields: /^tgcourt/, place: 195 },
  { fields: /^tgroom2$/, place: 194 },
  { fields: /^tvglen/, place: 204 },
  { fields: /^ebexit6$/, place: 182 },
  { fields: /^ebroad/, place: 182 },
  { fields: /^eb/, place: 181 },
  { fields: /^rgcock/, place: 208 },
  { fields: /^fepic/, place: 238 },
  { fields: /^feroad2$/, place: 246 },
  { fields: /^ehenter4$/, place: 183 },
  /** The world map has its entrance on a square of this place. */
  { fields: /^eapod1$/, place: 48 },
];
/** The test fields have the names of places where they are not. */
const TEST_FIELDS = /^laguna/;

/** The places with an equal name are one zone, with the lowest ID. */
const nameOf = (place: number) => names.places[place].trim();
const zoneOfPlace = (place: number): number | undefined => {
  const name = nameOf(place);
  if (!name || name.startsWith('??')) return undefined;
  return names.places.findIndex((other) => other.trim() === name);
};

/**
 * The game does not use these zones. No door and no script goes to them,
 * except the test field "test2", which goes to the zone 108.
 */
const UNUSED_ZONES = [108, 144];

export function zoneOfField(id: number): number | undefined {
  const field = FIELDS[id];
  if (!field || TEST_FIELDS.test(field.name)) return undefined;
  const place =
    field.places[0] ??
    UNNAMED_FIELDS.find(({ fields }) => fields.test(field.name))?.place;
  const zone = place === undefined ? undefined : zoneOfPlace(place);
  return zone && UNUSED_ZONES.includes(zone) ? undefined : zone;
}

interface ZoneRule {
  zones: number[];
  periods: [first: Rule, end?: Rule][];
}

const DOLLET_END = at(140, 'bghall_3');
/** The parts of the story in which the player can go to a zone, when the rules of the fields are not exact. */
export const ZONE_RULES: ZoneRule[] = [
  { zones: [66], periods: [[START]] },
  { zones: [73], periods: [[at(177, 'bgroad_9')]] },
  { zones: [76], periods: [[at(150, 'bgpaty_1')]] },
  { zones: [82], periods: [[at(563, 'fhdeck5')]] },
  { zones: [84], periods: [[at(45, 'bcport_2'), DISC_4]] },
  { zones: [89], periods: [[at(205, 'bggate_5')]] },
  { zones: [92], periods: [[at(20, 'bdview1')]] },
  {
    zones: [93, 94],
    periods: [[at(65, 'dosea_2'), DOLLET_END], [GALBADIA]],
  },
  { zones: [100], periods: [[at(92, 'doopen_2'), DOLLET_END], [GALBADIA]] },
  { zones: [95, 96, 97, 98], periods: [[GALBADIA]] },
  { zones: [99], periods: [[at(110, 'doan1_1'), DOLLET_END]] },
  { zones: [101], periods: [[at(235, 'titown4')]] },
  { zones: [102], periods: [[at(275, 'titv1')]] },
  { zones: [104, 105, 107, 109], periods: [[at(270, 'tiagit2')]] },
  { zones: [112, 121], periods: [[at(320, 'ggview1'), DISC_3]] },
  { zones: [118, 120, 123], periods: [[at(893, 'ggback1')]] },
  {
    zones: [129, 130, 131],
    periods: [[at(222, 'glstaup4'), at(235, 'titown4')], [at(350, 'glsta2')]],
  },
  { zones: [128], periods: [[at(350, 'glsta2')]] },
  { zones: [127], periods: [[at(354, 'glfury1')]] },
  { zones: [126], periods: [[at(372, 'glprefr2')]] },
  { zones: [132], periods: [[at(362, 'glgate1')]] },
  { zones: [135], periods: [[at(421, 'gpcell1'), PRISON_END]] },
  { zones: [136], periods: [[PRISON_END, at(456, 'gmpark1')]] },
  { zones: [137], periods: [[at(456, 'gmpark1'), at(498, 'bggate_5')]] },
  {
    zones: [146, 147, 148, 149, 150, 152, 153, 154],
    periods: [[at(640, 'fhdeck1')]],
  },
  { zones: [151], periods: [[at(720, 'bgroad_9')]] },
  { zones: [155], periods: [[at(1570, 'fhdeck2')]] },
  { zones: [156], periods: [[at(1650, 'etsta1')]] },
  { zones: [158], periods: [[at(1740, 'ewpanel2')]] },
  { zones: [164, 165, 166], periods: [[at(2000, 'epmeet1')]] },
  { zones: [170, 171, 172], periods: [[at(2100, 'esview1')]] },
  { zones: [173, 180], periods: [[LUNAR_CRY]] },
  {
    zones: [188],
    periods: [[{ from: 900, proof: { entrance: 'ehenter2' } }]],
  },
  {
    zones: [182],
    periods: [
      [at(290, 'tigate1'), GALBADIA],
      [{ from: 3800, proof: { entrance: 'ebinto1' } }],
    ],
  },
  { zones: [208], periods: [[at(3007, 'rgroad3')]] },
  { zones: [213], periods: [[at(3000, 'rghatch1')]] },
  { zones: [227], periods: [[GARDEN]] },
  { zones: [228], periods: [[at(4005, 'ffhill1')]] },
  { zones: [249], periods: [[at(4000, 'glwitch3'), at(4005, 'ffhill1')]] },
];
/** The part of the Garden of Balamb that does not change is open from the start. */
const GARDEN_START = /^bg(?!md|mast|room_[13]$)/;

const firstOfField = (name: string) => {
  if (GARDEN_START.test(name)) return START.from;
  const rule = DRAW_POINT_RULES.find(({ fields }) => fields.test(name));
  return rule?.from ?? fieldStart(name);
};

const smallest = (values: number[]) => Math.min(...values);
const largest = (values: number[]) => Math.max(...values);

/** The first story value on a disc that does not have the fields. */
const endOfDiscs = (all: Field[]) => {
  const named = all.filter(({ places }) => places.length);
  const own = named.length ? named : all;
  const last = largest(own.flatMap(({ discs }) => discs));
  return DISC_STORY.find(({ disc }) => disc > last)?.first;
};

/** The first event after the last story value at which the analysis finds a path to the fields. */
const endOfPaths = (own: Field[]) => {
  const reached = own.flatMap(({ story }) => story ?? []);
  if (!reached.length) return undefined;
  const last = largest(reached.map(([, until]) => until));
  return timeline.find(({ story }) => story > last)?.story;
};

const period = (from: number, until?: number): StoryPeriod =>
  until === undefined ? [from] : [from, until];

function endOf(own: Field[]): number | undefined {
  const disc = endOfDiscs(own);
  if (disc === undefined) return undefined;
  return Math.min(disc, endOfPaths(own) ?? disc);
}

/** The discs do not prove that the player can get to these places on foot, before the Garden can travel. */
const isFar = (region: number, place: number) =>
  region === WINHILL_REGION || /^(Isla|Archip)/.test(names.places[place]);
const WINHILL_REGION = 6;

const regionOfCell = new Map(
  worldMap.regions.flatMap(({ id, cells }) =>
    cells.map((cell) => [cell, id] as const),
  ),
);
/** The regions without battles are only sea. */
const SEA_REGIONS = new Set(
  worldMap.regions
    .map(({ id }) => id)
    .filter((id) => !world.encounters.some(({ region }) => region === id)),
);

function startOnMap(region: number, place: number) {
  const from = regionStart(region);
  return isFar(region, place) ? Math.max(from, GARDEN.from) : from;
}

export interface Zone {
  id: number;
  area: string;
  periods: StoryPeriod[];
  /** The squares of the map of the world. */
  cells?: number[];
  center?: { x: number; y: number };
  fields: number[];
}

const FIELDS_BY_ZONE = Map.groupBy(
  Object.keys(FIELDS).map(Number),
  zoneOfField,
);

function mapZones(): Zone[] {
  return worldMap.places.flatMap(({ id, cells, center }) => {
    if (zoneOfPlace(id) === undefined) return [];
    const regions = [
      ...new Set(cells.map((cell) => regionOfCell.get(cell) as number)),
    ].filter((region) => !SEA_REGIONS.has(region));
    const starts = regions.map((region) => startOnMap(region, id));
    return [
      {
        id,
        area: areaOf(id),
        periods: [period(smallest(starts))],
        cells,
        center,
        fields: FIELDS_BY_ZONE.get(id) ?? [],
      },
    ];
  });
}

function periodsOfFields(id: number, own: Field[]): StoryPeriod[] {
  const end = endOf(own);
  const rule = ZONE_RULES.find(({ zones }) => zones.includes(id));
  if (rule)
    return rule.periods.map(([first, last]) =>
      period(
        first.from,
        last?.from ?? (end && end > first.from ? end : undefined),
      ),
    );
  return [period(smallest(own.map(({ name }) => firstOfField(name))), end)];
}

function placeZones(): Zone[] {
  const onMap = new Set(worldMap.places.map(({ id }) => id));
  return [...FIELDS_BY_ZONE].flatMap(([id, ids]) =>
    id === undefined || onMap.has(id)
      ? []
      : [
          {
            id,
            area: areaOf(id),
            periods: periodsOfFields(
              id,
              ids.map((field) => FIELDS[field]),
            ),
            fields: ids,
          },
        ],
  );
}

export const ZONES: Zone[] = [...mapZones(), ...placeZones()].sort(
  (a, b) => a.id - b.id,
);

export const zoneOfPoint = ({ world: place, fields }: DrawPoint) =>
  place
    ? zoneOfPlace(place.place)
    : fields.map(({ field }) => zoneOfField(field)).find((id) => id);

/** The part of a period in which the player can go to the zone. */
function inZone(
  [from, until = Infinity]: StoryPeriod,
  zone: Zone | undefined,
): StoryPeriod[] {
  if (!zone) return [period(from, finite(until))];
  return zone.periods.flatMap(([first, last = Infinity]) => {
    const start = Math.max(from, first);
    const end = Math.min(until, last);
    return start < end ? [period(start, finite(end))] : [];
  });
}
const finite = (value: number) => (value === Infinity ? undefined : value);

/** The parts of the story with a draw point. A field is only on some discs. */
export function drawPointPeriods(point: DrawPoint): StoryPeriod[] {
  const zone = ZONES.find(({ id }) => id === zoneOfPoint(point));
  if (point.world)
    return [period(startOnMap(point.world.region, point.world.place))];
  return joined(
    point.fields.flatMap(({ field }) => {
      const own = FIELDS[field];
      const rule = DRAW_POINT_RULES.find(({ fields }) => fields.test(own.name));
      const from = rule?.from ?? fieldStart(own.name);
      return inZone(period(from, endOfDiscs([own])), zone);
    }),
  );
}

/** Join the parts that touch. */
export function joined(periods: StoryPeriod[]): StoryPeriod[] {
  const parts: StoryPeriod[] = [];
  for (const [from, until] of periods.sort(([a], [b]) => a - b)) {
    const last = parts.at(-1);
    const end = last?.[1];
    if (!last || (end !== undefined && end < from))
      parts.push(period(from, until));
    else if (end !== undefined)
      parts[parts.length - 1] = period(
        last[0],
        until === undefined ? undefined : Math.max(end, until),
      );
  }
  return parts;
}

/** The entrances to a town have the name of its area. */
const TOWN_ENTRANCES =
  /^(bggate|bcgate|dogate|gg|glrent|tigate|fhparar|gfv|tgview|ec|ehenter)/;
/** The two ends of the valley are near, so the map shows only one of them. */
const VALLEY = /^tvglen/;
/** The map does not show the Garden as a town. Its entrance is on the two segments next to this point. */
const BALAMB_GARDEN_ENTRANCE = { x: 1216, y: 544 };
/** It opens at the same point as the entrance of Fisherman's Horizon. */
const HIDDEN_ENTRANCE = 'fhdeck2';

export interface Entrance {
  x: number;
  y: number;
  zone: number;
  /** Only for the towns, which have several zones. */
  area?: string;
  period: StoryPeriod;
  /** The map has no model of the place, so the position is near the entrance. */
  isApproximate?: true;
}

const eventAt = (value: number) =>
  timeline.find(({ story }) => story >= value)?.story;

function periodOfEntrances(all: typeof worldMap.entrances): StoryPeriod {
  const ids = new Set(all.map(({ field }) => field));
  const story = world.entrances
    .filter(({ field }) => ids.has(field))
    .flatMap((entrance) => entrance.story);
  const region = regionOfCell.get(all[0].segment) as number;
  const zone = zoneOfField(all[0].field);
  const [zoneStart, zoneEnd = Infinity] = ZONES.flatMap(({ id, periods }) =>
    id === zone ? periods : [],
  ).slice(-1)[0];
  const open = smallest(story.map(([first]) => first));
  const end = Math.min(
    zoneEnd,
    eventAt(largest(story.map(([, last]) => last)) + 1) ?? Infinity,
  );
  const start = Math.max(
    open,
    zoneStart,
    SEA_REGIONS.has(region) ? 0 : regionStart(region),
  );
  return period(start < end ? start : open, finite(end));
}

export function mapEntrances(): Entrance[] {
  const groups = Map.groupBy(
    worldMap.entrances.filter(
      ({ field }) => FIELDS[field].name !== HIDDEN_ENTRANCE,
    ),
    ({ field, x, y }) => {
      const zone = zoneOfField(field) as number;
      const { name } = FIELDS[field];
      if (TOWN_ENTRANCES.test(name)) return areaOf(zone);
      return VALLEY.test(name) ? String(zone) : `${zone} ${x} ${y}`;
    },
  );
  return [...groups].map(([key, all]) => {
    const [{ field, x, y, isApproximate }] = all;
    const isGarden = key === 'balambGarden';
    return {
      ...(isGarden ? BALAMB_GARDEN_ENTRANCE : { x, y }),
      zone: zoneOfField(field) as number,
      ...(AREA_NAMES.includes(key) && { area: key }),
      period: periodOfEntrances(all),
      ...((isApproximate || isGarden) && { isApproximate: true }),
    };
  });
}

const GROUNDS: Record<string, number[]> = {
  forest: [0, 1, 2, 3, 4, 5],
  plain: [6, 7],
  desert: [8],
  snow: [9],
  beach: [10],
  city: [12],
  rock: [14],
  slope: [15, 16, 17, 18, 23, 24, 25],
  track: [27, 28],
};
export const groundOf = (ground: number) => {
  const found = Object.keys(GROUNDS).find((name) =>
    GROUNDS[name].includes(ground),
  );
  if (!found) throw new Error(`The ground ${ground} has no name`);
  return found;
};
