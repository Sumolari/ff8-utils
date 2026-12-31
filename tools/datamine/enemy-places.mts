// Find where each enemy appears in random battles, and in which parts of the story.
import { DISC_STORY } from './access.mts';
import { fieldStart, LUNAR_CRY, periodsInField } from './availability.mts';
import { ofEdition } from './editions.mts';
import worldJson from './output/world.json' with { type: 'json' };
import worldMapJson from './output/world-map.json' with { type: 'json' };
import { FIELDS, type Field, groundOf, ZONES, type Zone } from './places.mts';
import { NAMED_STORIES } from './story-names.mts';

const world = ofEdition('world', worldJson);
const worldMap = ofEdition('world-map', worldMapJson);

/** Without an end, the period goes to the end of the game. */
export type Period = [from: number, until?: number];
export interface EnemyPlaces {
  periods: Period[];
  /** The grounds are only for the zones of the map of the world. */
  zones: { id: number; grounds?: string[] }[];
}

/**
 * The scripts of the entrance (`bggate_1`) and of the bridge (`bgsido_5`) of Balamb Garden start and
 * stop its random battles at these story values: the groups fight in the Garden between them.
 */
const GARDEN_BATTLES: [first: number, last: number] = [490, 559];
/** The fields of the training center always have battles. */
const TRAINING_CENTER = /^bgmon/;

/** The start and the end of a period are events with a name. */
const EVENTS = [...NAMED_STORIES, ...DISC_STORY.map(({ first }) => first)].sort(
  (a, b) => a - b,
);
const eventBefore = (story: number) =>
  EVENTS.findLast((event) => event <= story) ?? 0;
const eventAfter = (story: number) => EVENTS.find((event) => event >= story);

const common = (some: Period[], others: Period[]): Period[] =>
  some.flatMap(([from, until = Infinity]) =>
    others.flatMap(([otherFrom, otherUntil = Infinity]): Period[] => {
      const start = Math.max(from, otherFrom);
      const end = Math.min(until, otherUntil);
      if (start >= end) return [];
      return [end === Infinity ? [start] : [start, end]];
    }),
  );

function join(periods: Period[]): Period[] {
  const joined: Period[] = [];
  for (const [from, until] of periods.toSorted(([a], [b]) => a - b)) {
    const last = joined.at(-1);
    if (last && (last[1] === undefined || from <= last[1])) {
      if (last[1] === undefined) continue;
      if (until === undefined) last.length = 1;
      else last[1] = Math.max(last[1], until);
    } else joined.push(until === undefined ? [from] : [from, until]);
  }
  return joined;
}

const LAST_STORY = 5000;
const ALWAYS: Period[] = [[0]];
const periodOf = ([first, last]: [number, number]): Period => {
  const until = last < LAST_STORY ? eventAfter(last + 1) : undefined;
  const from = eventBefore(first);
  return until === undefined ? [from] : [from, until];
};

interface Battles {
  battles: number[];
  periods: Period[];
  ground?: string;
}

const regionOfCell = new Map(
  worldMap.regions.flatMap(({ id, cells }) =>
    cells.map((cell) => [cell, id] as const),
  ),
);

function battlesOnMap(cells: number[]): Battles[] {
  const regions = new Set(cells.map((cell) => regionOfCell.get(cell)));
  return world.encounters
    .filter(({ region }) => regions.has(region))
    .flatMap(({ afterLunarCry, encounters: battles, ground }): Battles[] => {
      const own = { battles, ground: groundOf(ground) };
      if (!afterLunarCry) return [{ ...own, periods: [[0]] }];
      return [
        { ...own, periods: [[0, LUNAR_CRY.from]] },
        {
          ...own,
          battles: afterLunarCry.encounters,
          periods: [[LUNAR_CRY.from]],
        },
      ];
    });
}

/** The story values with a field, and with an enemy in it. The scripts prove the start. */
function periodsOfField(enemy: number, { name, story }: Field): Period[] {
  const last = story?.at(-1)?.[1] ?? LAST_STORY;
  return common(periodsInField(enemy, name) ?? [[fieldStart(name)]], [
    periodOf([0, last]),
  ]);
}

const battlesInFields = (enemy: number, ids: number[]): Battles[] =>
  ids.flatMap((id) => {
    const field = FIELDS[id];
    if (!field.randomStory) return [];
    const isInConflict =
      field.usesGardenBattles && !TRAINING_CENTER.test(field.name);
    return [
      {
        battles: field.randomEncounters,
        periods: [
          field.randomStory.map(periodOf),
          periodsOfField(enemy, field),
          isInConflict ? [periodOf(GARDEN_BATTLES)] : ALWAYS,
        ].reduce(common),
      },
    ];
  });

const battlesOf = (enemy: number, { cells, fields }: Zone) =>
  cells ? battlesOnMap(cells) : battlesInFields(enemy, fields);

/** The places of an enemy. The places with the same periods are together. */
export function placesOf(
  enemy: number,
  isIn: (battle: number) => boolean,
  enemyPeriods: Period[],
): EnemyPlaces[] {
  const groups = new Map<string, EnemyPlaces>();
  for (const zone of ZONES) {
    const own = battlesOf(enemy, zone).filter(({ battles }) =>
      battles.some(isIn),
    );
    const periods = common(
      common(join(own.flatMap((entry) => entry.periods)), enemyPeriods),
      zone.periods as Period[],
    );
    if (!periods.length) continue;
    const grounds = [...new Set(own.flatMap(({ ground }) => ground ?? []))];
    const key = JSON.stringify(periods);
    const group = groups.get(key) ?? { periods, zones: [] };
    group.zones.push({ id: zone.id, ...(grounds.length && { grounds }) });
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.periods[0][0] - b.periods[0][0]);
}
