// Decode the world map: encounters, draw points and entrances to fields.
import type { Disc } from './disc.mts';
import { readWords } from './field.mts';
import { ANY, atLeast, below, type StorySet } from './story.mts';

/** The files of the world map are at a fixed distance before this root file, in sectors. */
const WORLD_CODE_FILE = 2;
const WORLD_FILE_DISTANCE = 1072;
const MODEL_DISTANCE = 31_886;
const WORLD_FILE_SIZE = 1017740;
const WORLD_SECTION_COUNT = 47;
export const ENTRANCE_FILE = 3;
const ENTRANCE_SIZE = 24;
const REGION_COLUMNS = 32;
const TILE_COLUMNS = 128;
const TILES_PER_REGION = 4;
const FIRST_WORLD_DRAW_POINT = 129;
const DRAW_POINT_BLOCKS = 5;
const ESTHAR_REGION = 10;
const LUNAR_CRY_FIRST_GROUP = 80;
const SLOTS = 8;
const GROUP_SIZE = 2 * SLOTS;

const STORY_AT_LEAST = 0xff02;
const STORY_BELOW = 0xff03;
const END = 0xff05;
const TILE = 0xff07;
const PLACE = 0xff06;
const WARP = 0xff08;
const IF_BLOCK = 0xff0a;
const ELSE_IF = 0xff0c;
const ELSE = 0xff0d;
const RETURN = 0xff16;
const BATTLE = 0xff2b;
const GIVE_ITEM = 0xff37;
const ENTRY_SCRIPTS = [7, 9, 11, 36];
const PLACE_SCRIPTS = 36;

interface BattleGroup {
  rate: number;
  encounters: number[];
}
export interface WorldBattles extends BattleGroup {
  region: number;
  ground: number;
  afterLunarCry?: BattleGroup;
}
export interface WorldDrawPoint {
  tile: number;
  place: number;
  region: number;
  block: number;
}
export interface Entrance {
  field: number;
  tile: number | null;
  story: StorySet;
}

export interface WorldScriptBattle {
  encounter: number;
  /** Without it, the script does not name the place. */
  region: number | null;
}

/** The sections with the number of the region and of the name of each segment of the map. */
export const REGION_SECTION = 1;
export const PLACE_SECTION = 18;

const worldCodeSector = (disc: Disc) =>
  disc.rootSector(WORLD_CODE_FILE) + disc.worldShift;

/** The first sector of the 3D model of the world. */
export const modelSector = (disc: Disc) =>
  worldCodeSector(disc) - MODEL_DISTANCE;

export function loadWorld(disc: Disc): Buffer[] {
  const sector = worldCodeSector(disc) - WORLD_FILE_DISTANCE;
  const data = disc.read(sector, WORLD_FILE_SIZE);
  const offset = (i: number) =>
    i < WORLD_SECTION_COUNT ? data.readUInt32LE(4 * i) : data.length;
  return Array.from({ length: WORLD_SECTION_COUNT }, (_, i) =>
    data.subarray(offset(i), offset(i + 1)),
  );
}

/** Return the index of a map tile in the tables of regions and places. */
function regionIndex(tile: number): number {
  const column = Math.floor((tile % TILE_COLUMNS) / TILES_PER_REGION);
  const row = Math.floor(tile / TILE_COLUMNS / TILES_PER_REGION);
  return row * REGION_COLUMNS + column;
}

export function worldEncounters(sections: Buffer[]): WorldBattles[] {
  const table = sections[0].subarray(4);
  return Array.from({ length: table.length >> 2 }, (_, i) => {
    const [region, ground, group] = table.subarray(4 * i);
    const battles: WorldBattles = {
      region,
      ground,
      rate: sections[2][group],
      encounters: readWords(sections[3], group * GROUP_SIZE, SLOTS),
    };
    const late = group - LUNAR_CRY_FIRST_GROUP;
    if (
      region === ESTHAR_REGION &&
      late >= 0 &&
      late < sections[5].length >> 4
    ) {
      battles.afterLunarCry = {
        rate: sections[4][late],
        encounters: readWords(sections[5], late * GROUP_SIZE, SLOTS),
      };
    }
    return battles;
  });
}

export function worldDrawPoints(
  sections: Buffer[],
): Map<number, WorldDrawPoint> {
  const table = sections[34];
  const first = table.readUInt32LE(8 * DRAW_POINT_BLOCKS);
  const out = new Map<number, WorldDrawPoint>();
  for (let block = 0; block < DRAW_POINT_BLOCKS; block++) {
    const end = table.readUInt32LE(8 * block + 4);
    for (
      let offset = table.readUInt32LE(8 * block);
      offset < end;
      offset += 4
    ) {
      const tile = table.readUInt16LE(offset);
      out.set(FIRST_WORLD_DRAW_POINT + (offset - first) / 4, {
        tile,
        place: sections[PLACE_SECTION][regionIndex(tile)],
        region: sections[REGION_SECTION][regionIndex(tile)],
        block,
      });
    }
  }
  return out;
}

function scriptEntrances(
  section: Buffer,
  start: number,
  fields: number[],
): Entrance[] {
  const out: Entrance[] = [];
  const saved: StorySet[] = [];
  let story = ANY;
  let tile: number | null = null;
  for (let offset = start; offset < section.length - 3; offset += 4) {
    const [opcode, value] = readWords(section, offset, 2);
    if (opcode === STORY_AT_LEAST) {
      story &= atLeast(value);
    } else if (opcode === STORY_BELOW) {
      story &= below(value);
    } else if (opcode === TILE) {
      tile = value;
    } else if (opcode === IF_BLOCK) {
      saved.push(story);
    } else if (opcode === END || opcode === ELSE_IF || opcode === ELSE) {
      story = saved.at(-1) ?? story;
    } else if (opcode === WARP && value < fields.length) {
      out.push({ field: fields[value], tile, story });
    } else if (opcode === RETURN) {
      break;
    }
  }
  return out;
}

/** Return the number of the field of each entrance. */
export const entranceFields = (table: Buffer): number[] =>
  Array.from({ length: table.length / ENTRANCE_SIZE }, (_, i) =>
    table.readInt16LE(i * ENTRANCE_SIZE + 6),
  );

/** Return the scripts of the world map that go to a field. */
export function worldEntrances(sections: Buffer[], table: Buffer): Entrance[] {
  const fields = entranceFields(table);
  return ENTRY_SCRIPTS.flatMap((number) => {
    const section = sections[number];
    const out: Entrance[] = [];
    for (let i = 0; section.readUInt32LE(i); i += 4) {
      out.push(...scriptEntrances(section, section.readUInt32LE(i), fields));
    }
    return out;
  });
}

/** Return an operand of the scripts of the world map, with the segment of the map that the script names before it. */
function placedOperands(sections: Buffer[], wanted: number) {
  const section = sections[PLACE_SCRIPTS];
  const out: { value: number; segment: number | null }[] = [];
  for (let i = 0; section.readUInt32LE(i); i += 4) {
    let segment: number | null = null;
    for (
      let offset = section.readUInt32LE(i);
      offset < section.length - 3;
      offset += 4
    ) {
      const [opcode, value] = readWords(section, offset, 2);
      if (opcode === PLACE) segment = value;
      else if (opcode === wanted) out.push({ value, segment });
      else if (opcode === RETURN) break;
    }
  }
  return out;
}

/** Return the battles that the scripts of the world map start in a fixed place. */
export const worldScriptBattles = (sections: Buffer[]): WorldScriptBattle[] =>
  placedOperands(sections, BATTLE).map(({ value, segment }) => ({
    encounter: value,
    region: segment === null ? null : sections[REGION_SECTION][segment],
  }));

export interface WorldItem {
  item: number;
  amount: number;
}

/** Return the items that the scripts of the world map give. The script with the place is a different one. */
export const worldItems = (sections: Buffer[]): WorldItem[] =>
  placedOperands(sections, GIVE_ITEM).map(({ value }) => ({
    item: value & 0xff,
    amount: value >> 8,
  }));
