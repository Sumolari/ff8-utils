// The cards and the card players, in the form that the site uses.

import { LUNAR_CRY } from './availability.mts';
import { ofEdition } from './editions.mts';
import cardAiJson from './output/card-ai.json' with { type: 'json' };
import cardTableJson from './output/card-players.json' with { type: 'json' };
import cardValuesJson from './output/cards.json' with { type: 'json' };
import monstersJson from './output/enemies.json' with { type: 'json' };
import sourcesJson from './output/sources.json' with { type: 'json' };
import timelineJson from './output/timeline.json' with { type: 'json' };
import {
  FIELDS,
  joined,
  type StoryPeriod,
  ZONES,
  zoneOfField,
} from './places.mts';
import { ACTORS, placeOf } from './site-items.mts';
import { PICTURES, sceneOfField } from './site-places.mts';
import { FIRST_RARE_CARD, RARE_CARD_DECK_OFFSET } from './sources.mts';
import { STORY_MAX } from './story.mts';
import type { Monster } from './tables.mts';

const cardAi = ofEdition('card-ai', cardAiJson);
const cardTable = ofEdition('card-players', cardTableJson);
const cardValues = ofEdition('cards', cardValuesJson);
const monsters = ofEdition('enemies', monstersJson);
const sources = ofEdition('sources', sourcesJson);
const timeline = ofEdition('timeline', timelineJson);

/** The ranges are closed. */
type Ranges = [first: number, last: number][];
interface PlayerEvent {
  field: number;
  deck: number | null;
  /** Only if the player does not use the rules of a region. */
  rules: number | null;
  rareChance: number | null;
  search: number | null;
  strategy: number | null;
  levels: number | null;
  story: Ranges | null;
}
const SOURCES = sources.cards as Record<string, { enemyScripts?: number[] }>;
const EVENTS = cardTable.players as PlayerEvent[];
const MONSTERS = monsters as unknown as Record<string, Monster>;

/**
 * The scripts of these fields choose the levels at random. The number has all the levels that they can choose.
 * The keys are the field and the deck.
 */
const RANDOM_LEVELS: Record<string, number> = {
  '165 131': 0b1111,
  '167 131': 0b11111,
  '217 213': 0b1111111,
  '841 213': 0b1111111,
};

const bits = (value: number) =>
  Array.from({ length: 8 }, (_, bit) => bit).filter(
    (bit) => (value >> bit) & 1,
  );
/**
 * The first rules of each region and of its payment, from the start values of the script variables 272 to 287.
 * The messages of the field "dopub_2" give the names of the regions, and the meaning of each bit.
 */
const REGIONS: [name: string, rules: number][] = [
  ['balamb', 1],
  ['galbadia', 2],
  ['trabia', 12],
  ['centra', 14],
  ['dollet', 136],
  ['fishermansHorizon', 144],
  ['space', 223],
  ['esthar', 192],
];
const RULES = [
  'open',
  'same',
  'plus',
  'random',
  'suddenDeath',
  '',
  'sameWall',
  'elemental',
];
const RETRY = 32;
const rulesOf = (value: number) =>
  bits(value & ~RETRY).map((bit) => RULES[bit]);

/**
 * If the Queen of Cards wins the first card, her father draws a new one, and a player gets it.
 * The field "dopub_2" has these exchanges and the messages about them.
 */
export const QUEEN_DECK = 72;
export const QUEEN_CARDS = [
  { needs: 80, card: 100, deck: 23 },
  { needs: 86, card: 104, deck: 25 },
  { needs: 81, card: 77, deck: 39 },
  { needs: 94, card: 97, deck: 76 },
  { needs: 97, card: 95, deck: 110 },
];

/**
 * Where the Queen of Cards goes from each region, in eighths: the scripts divide a random number from 0 to 255 by 32.
 * The regions have the order of `REGIONS`. The README tells how to find these numbers in the scripts.
 */
export const QUEEN_ROUTES: [region: number, eighths: number][][] = [
  [
    [1, 5],
    [4, 3],
  ],
  [
    [5, 5],
    [0, 1],
    [3, 1],
    [4, 1],
  ],
  [
    [4, 4],
    [0, 2],
    [6, 2],
  ],
  [
    [1, 3],
    [4, 3],
    [5, 2],
  ],
  [
    [1, 5],
    [0, 3],
  ],
  [
    [7, 5],
    [3, 2],
    [4, 1],
  ],
  [
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 1],
    [4, 1],
    [5, 1],
    [6, 1],
    [7, 1],
  ],
  [
    [6, 4],
    [2, 2],
    [4, 1],
    [5, 1],
  ],
];

/** The game reads only 7 levels, but the scripts of 4 players also set the bit of the level 8. */
const HIGHEST_LEVEL = 7;
const levelsOf = ({ field, deck, levels }: PlayerEvent) =>
  bits(levels ?? RANDOM_LEVELS[`${field} ${deck}`])
    .map((bit) => bit + 1)
    .filter((level) => level <= HIGHEST_LEVEL);

/** The analysis finds no path to the Ragnarok on the last disc. The scripts show its players from the story 3900. */
const LAST_RAGNAROK_STORY: Ranges = [[4000, STORY_MAX]];
/** The scripts do not say when the people of the Lunar Base get to their pod, but before this event they are in space. */
const POD = /^eapod1$/;
/** These fields change the story when the party gets there, and their players stay until the party goes out. */
const ARRIVALS: Record<string, Ranges> = {
  ggview1: [[315, 320]],
  ssblock1: [[2502, 2504]],
};

function storyOf({ field, story }: PlayerEvent): Ranges | null {
  const { name } = FIELDS[field];
  if (/^rg/.test(name)) return [...(story ?? []), ...LAST_RAGNAROK_STORY];
  if (POD.test(name))
    return (story ?? []).filter(([first]) => first >= LUNAR_CRY.from);
  return ARRIVALS[name] ?? story;
}

const STORY = timeline.map(({ story }) => story);
const isIn = (ranges: Ranges, story: number) =>
  ranges.some(([first, last]) => story >= first && story <= last);

/**
 * The parts of the story with the player in one field. The analysis finds no path to a field while the story does
 * not let the player walk, so only a value with a path to the field and without the player is a break.
 */
function periodsOfEvent({ field, story }: PlayerEvent): StoryPeriod[] {
  const present = story as Ranges;
  const open = (FIELDS[field].story ?? []) as Ranges;
  const first = present[0][0];
  const last = (present.at(-1) as Ranges[number])[1];
  return [first, ...STORY.filter((value) => value > first)].flatMap(
    (value, i, all): StoryPeriod[] => {
      const isBreak = isIn(open, value) && !isIn(present, value);
      if (value > last || isBreak) return [];
      const next = all[i + 1];
      return [next === undefined ? [value] : [value, next]];
    },
  );
}

const common = (a: StoryPeriod[], b: StoryPeriod[]): StoryPeriod[] =>
  a.flatMap(([from, until = Infinity]) =>
    b.flatMap(([first, last = Infinity]): StoryPeriod[] => {
      const start = Math.max(from, first);
      const end = Math.min(until, last);
      if (start >= end) return [];
      return [end === Infinity ? [start] : [start, end]];
    }),
  );

const playersOfField = (field: number, deck: number) =>
  (ACTORS[field] ?? []).filter(({ decks }) => decks?.includes(deck));

/** One script does not select a region, so it is the one of the other players of the zone. */
const regionOf = (fields: number[], deck: number, zone: number) =>
  fields
    .flatMap((field) => playersOfField(field, deck))
    .find(({ region }) => region !== undefined)?.region ??
  Object.entries(ACTORS)
    .filter(([field]) => zoneOfField(Number(field)) === zone)
    .flatMap(([, actors]) => actors)
    .find(({ region }) => region !== undefined)?.region;

/** A person or a main character. The game does not show the other players: one has an empty object and one has no model. */
const HAS_SHAPE = /^[pd]/;

/** The key of a name in the files of names. */
const keyOf = (name: string) =>
  name
    .normalize('NFD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

interface Position {
  field: number;
  model?: string;
  mark?: [x: number, y: number];
}
function isInPicture({ field, mark }: Position) {
  const { width, height } = PICTURES[sceneOfField.get(field) as string];
  if (!mark) return false;
  const [x, y] = mark;
  return x > 0 && y > 0 && x < width && y < height;
}

function sitePlayer(own: PlayerEvent[]) {
  const { rules } = own[0];
  const deck = own[0].deck as number;
  const zone = zoneOfField(own[0].field) as number;
  const fields = [...new Set(own.map(({ field }) => field))];
  const positions = fields.flatMap((field) =>
    playersOfField(field, deck).flatMap(({ marks, model }) =>
      marks.map((mark) => ({ field, mark, model })),
    ),
  );
  const { field, mark, model }: Position = positions.find(isInPicture) ??
    positions[0] ?? {
      field: fields[0],
      model: playersOfField(fields[0], deck)[0]?.model,
    };
  const name = fields
    .flatMap((field) => playersOfField(field, deck))
    .find((actor) => actor.model === model && actor.name)?.name;
  const card = deck - RARE_CARD_DECK_OFFSET;
  const isOwner = card >= FIRST_RARE_CARD;
  const chances = own.map(({ rareChance }) => rareChance as number);
  const open = ZONES.find(({ id }) => id === zone)?.periods ?? [];
  return {
    deck,
    zone,
    ...placeOf(field, undefined, mark),
    ...(model && HAS_SHAPE.test(model) && { model }),
    ...(name && { name: keyOf(name) }),
    region: regionOf(fields, deck, zone),
    ...(rules !== null && { rules: rulesOf(rules) }),
    levels: [...new Set(own.flatMap(levelsOf))].sort((a, b) => a - b),
    difficulties: [...new Set(own.map(({ search }) => (search ?? 0) & 7))].sort(
      (a, b) => a - b,
    ),
    ...(own.some(({ search }) => (search ?? 0) & 16) && { isCheater: true }),
    profiles: [
      ...new Set(
        own.map(({ search, strategy }) => `${search ?? 0} ${strategy ?? 0}`),
      ),
    ].map((profile) => profile.split(' ').map(Number)),
    ...(isOwner && { card }),
    chance: [Math.min(...chances), Math.max(...chances)],
    periods: joined(common(joined(own.flatMap(periodsOfEvent)), open)),
  };
}

/** One deck in one zone is one player, although several scripts or fields have it. */
export const PLAYERS = [
  ...Map.groupBy(
    EVENTS.map((event) => ({ ...event, story: storyOf(event) })).filter(
      ({ field, deck, story }) =>
        story?.length && deck !== null && zoneOfField(field) !== undefined,
    ),
    ({ field, deck }) => `${zoneOfField(field)} ${deck}`,
  ).values(),
]
  .map(sitePlayer)
  .filter(({ periods }) => periods.length)
  .sort((a, b) => a.zone - b.zone || a.deck - b.deck);

/** The players with a thumbnail of their 3D model. */
export const PLAYER_MODELS = [
  ...new Set(PLAYERS.flatMap(({ model }) => model ?? [])),
].sort();

const enemiesWith = (card: number, kinds: ('card' | 'rareCard' | 'drop')[]) =>
  Object.keys(MONSTERS).filter((id) =>
    kinds.some((kind) => MONSTERS[id].cards[kind] === card),
  );

/** The enemies whose scripts give the card. */
const givers = (card: number) =>
  (SOURCES[card]?.enemyScripts ?? []).map(String);

/** `nameOf` gives nothing for the enemies that are not on the site. */
export function siteCards(nameOf: (id: string) => string | undefined) {
  const names = (ids: string[]) => ids.flatMap((id) => nameOf(id) ?? []);
  return {
    cards: cardValues.map(
      ({ top, left, right, bottom, element, power }, card) => ({
        values: [top, left, right, bottom],
        power,
        ...(element && { element }),
        change: names(enemiesWith(card, ['card', 'rareCard'])),
        drop: names(enemiesWith(card, ['drop'])),
        ...(givers(card).length && { given: names(givers(card)) }),
      }),
    ),
    players: PLAYERS,
    models: PLAYER_MODELS,
    regions: REGIONS.map(([name, rules]) => ({
      name,
      rules: rulesOf(rules),
    })),
    ai: cardAi,
    queen: { deck: QUEEN_DECK, cards: QUEEN_CARDS, routes: QUEEN_ROUTES },
  };
}
