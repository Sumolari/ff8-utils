// Draw the picture of each field, and find the draw points and the exits on it.
import { createHash } from 'node:crypto';
import { DEBUG_FIELD, DISC_STORY } from './access.mts';
import { Disc, type DiscSource, unlzs } from './disc.mts';
import {
  type FieldData,
  type FieldSections,
  type GatewayLine,
  gatewayLines,
  loadFields,
  readWords,
  type Script,
  scripts,
} from './field.mts';
import { rgbaOf } from './images.mts';
import { PUSH } from './story.mts';

const TILE_ENTRY = 16;
const TILE = 16;
const LAST_TILE = 0x7fff;
const PALETTES = 12 + 4096;
const PALETTE_SIZE = 512;
const PIXELS = 12 + 12288;
const PIXEL_ROW = 1664;
const PAGE_WIDTH = 128;
const BYTE_PIXELS = 1;
/** The tiles with a different mode add their light to the picture. */
const NORMAL_BLEND = 4;
const NO_ANIMATION = 255;

const DRAW_POINT = 0x137;
const DRAW_POINT_VISIBILITY = 0x155;
export const SET_POSITION = 0x1e;
export const SET_LINE = 0x39;
/** The instructions that change the field, and their number of operands. The first one is the field. */
const MAP_JUMPS = [
  [0x29, 4],
  [0x2a, 5],
  [0x5c, 2],
];
const CALCULATE = 1;
const NEGATIVE = 5;
const FIXED_POINT = 4096;
/** The smallest distance to the camera: a door can be behind it. */
const NEAREST = 1;

export type Vector = [x: number, y: number, z: number];
export interface Mark {
  x: number;
  y: number;
}
export interface ScenePoint {
  drawPoint: number;
  /** Without it, the scripts do not give a fixed position. */
  mark: Mark | null;
  /** The player sees it only with the ability "Move-Find". */
  isHidden: boolean;
}
export interface SceneExit extends Mark {
  /** The number of a field. The numbers below 72 are the world map. */
  to: number;
}
export interface Scene {
  width: number;
  height: number;
  pixels: Buffer;
  points: ScenePoint[];
  exits: SceneExit[];
}

interface Tile {
  x: number;
  y: number;
  depth: number;
  page: number;
  hasBytes: boolean;
  palette: number;
  u: number;
  v: number;
}

function visibleTiles(map: Buffer): Tile[] {
  const tiles: Tile[] = [];
  for (let at = 0; at + TILE_ENTRY <= map.length; at += TILE_ENTRY) {
    const x = map.readInt16LE(at);
    if (x === LAST_TILE) break;
    const [depth, texture, palette] = readWords(map, at + 4, 3);
    const [u, v, , blend, animation, state] = map.subarray(at + 10);
    const isVisible = animation === NO_ANIMATION || state === 0;
    tiles.push({
      x,
      y: map.readInt16LE(at + 2),
      depth: isVisible && blend === NORMAL_BLEND ? depth : Number.NaN,
      page: texture & 15,
      hasBytes: ((texture >> 7) & 3) === BYTE_PIXELS,
      palette: (palette >> 6) & 15,
      u,
      v,
    });
  }
  return tiles;
}

function drawTile(
  { x, y, page, hasBytes, palette, u, v }: Tile,
  image: Buffer,
  paint: (x: number, y: number, color: number) => void,
) {
  const colors = PALETTES + palette * PALETTE_SIZE;
  for (let row = 0; row < TILE; row++) {
    const start = PIXELS + (v + row) * PIXEL_ROW + page * PAGE_WIDTH;
    for (let column = 0; column < TILE; column++) {
      const at = u + column;
      const byte = image[start + (hasBytes ? at : at >> 1)];
      const index = hasBytes ? byte : at & 1 ? byte >> 4 : byte & 15;
      const color = image.readUInt16LE(colors + 2 * index);
      if (color) paint(x + column, y + row, color);
    }
  }
}

/** Return a function that gives the position of a place of the field on its picture. */
function camera(ca: Buffer, left: number, top: number) {
  const axes = [0, 1, 2].map((row) =>
    [0, 1, 2].map((i) => ca.readInt16LE(6 * row + 2 * i) / FIXED_POINT),
  );
  const origin = [0, 1, 2].map((i) => ca.readInt32LE(20 + 4 * i));
  const zoom = ca.readUInt16LE(36);
  return (place: Vector) => {
    const [x, y, depth] = axes.map((axis, i) =>
      axis.reduce((sum, value, j) => sum + value * place[j], origin[i]),
    );
    const distance = Math.max(depth, NEAREST);
    return {
      x: (x * zoom) / distance - left,
      y: (y * zoom) / distance - top,
      isBehind: depth <= 0,
    };
  };
}

export const middle = ([a, b]: GatewayLine['line']): Vector =>
  a.map((value, i) => (value + b[i]) / 2) as Vector;

/** The numbers that a script gives to an instruction, if all of them are fixed. */
function fixedOperands(
  { code }: Script,
  index: number,
  count: number,
): number[] | null {
  const operands: number[] = [];
  for (let at = index - 1; operands.length < count; at--) {
    const isNegative =
      code[at]?.opcode === CALCULATE && code[at].argument === NEGATIVE;
    if (isNegative) at--;
    if (code[at]?.opcode !== PUSH) return null;
    const value = code[at].argument ?? 0;
    operands.unshift(isNegative ? -value : value);
  }
  return operands;
}

export function operandsIn(own: Script[], opcode: number, count: number) {
  return own.flatMap((script) =>
    script.code.flatMap((instruction, index) => {
      if (instruction.opcode !== opcode) return [];
      const operands = fixedOperands(script, index, count);
      return operands ? [operands] : [];
    }),
  );
}

export const byEntity = (all: Script[]) =>
  Object.values(Object.groupBy(all, ({ entity }) => entity)) as Script[][];

/** The scripts change the field when the player walks on a line. */
const scriptDoors = (all: Script[]): GatewayLine[] =>
  byEntity(all).flatMap((own) => {
    const [line] = operandsIn(own, SET_LINE, 6);
    if (!line) return [];
    const targets = MAP_JUMPS.flatMap(([opcode, count]) =>
      operandsIn(own, opcode, count).map(([to]) => to),
    );
    return [...new Set(targets)].map((to) => ({
      to,
      line: [line.slice(0, 3), line.slice(3)] as [Vector, Vector],
    }));
  });

function drawPointsOf(
  all: Script[],
  markOf: (place: Vector) => Mark | null,
): ScenePoint[] {
  return byEntity(all).flatMap((own) => {
    const numbers = new Set(operandsIn(own, DRAW_POINT, 1).flat());
    const [position] = operandsIn(own, SET_POSITION, 3);
    const [visibility] = operandsIn(own, DRAW_POINT_VISIBILITY, 1);
    return [...numbers].map((drawPoint) => ({
      drawPoint,
      mark: position ? markOf(position as Vector) : null,
      isHidden: visibility?.[0] === 0,
    }));
  });
}

/** The size of the picture of a field, and a function that gives the position of a place on it. */
export function readView(parts: FieldSections) {
  const tiles = visibleTiles(parts.map);
  if (!tiles.length) return null;
  const left = Math.min(...tiles.map(({ x }) => x));
  const top = Math.min(...tiles.map(({ y }) => y));
  const exactMarkOf = camera(parts.ca, left, top);
  return {
    tiles,
    left,
    top,
    width: Math.max(...tiles.map(({ x }) => x)) + TILE - left,
    height: Math.max(...tiles.map(({ y }) => y)) + TILE - top,
    exactMarkOf,
    markOf: (place: Vector) => {
      const { x, y, isBehind } = exactMarkOf(place);
      return { x: Math.round(x), y: Math.round(y), isBehind };
    },
  };
}

export function readScene(parts: FieldSections, image: Buffer): Scene | null {
  const view = readView(parts);
  if (!view) return null;
  const { tiles, left, top, width, height, markOf } = view;
  const pixels = Buffer.alloc(width * height * 4);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  for (const tile of tiles
    .filter(({ depth }) => !Number.isNaN(depth))
    .sort((a, b) => b.depth - a.depth))
    drawTile(tile, image, (x, y, color) =>
      pixels.set(rgbaOf(color), ((y - top) * width + x - left) * 4),
    );
  const all = scripts(parts.jsm);
  // Some doors are out of the picture, so their marks are at its edge.
  const inside = (value: number, length: number) =>
    Math.max(0, Math.min(length, value));
  const exits = [...gatewayLines(parts.inf), ...scriptDoors(all)].map(
    ({ to, line }) => {
      const { x, y, isBehind } = markOf(middle(line));
      return {
        to,
        x: inside(x, width),
        y: isBehind ? height : inside(y, height),
      };
    },
  );
  return {
    width,
    height,
    pixels,
    points: drawPointsOf(all, (place) => {
      const { isBehind, ...mark } = markOf(place);
      return isBehind ? null : mark;
    }),
    exits,
  };
}

const loadScene = (disc: Disc, { parts, picture }: FieldData) =>
  readScene(parts, unlzs(disc.read(...picture)));

export interface NamedScene extends Scene {
  /** The fields with this picture. */
  fields: number[];
}

const addOnce = <T,>(list: T[], values: T[]) => {
  const known = new Set(list.map((value) => JSON.stringify(value)));
  list.push(...values.filter((value) => !known.has(JSON.stringify(value))));
};

/** Return the pictures of the fields of all the discs. A field can use the picture of a different one. */
export function loadScenes(source: DiscSource): Map<string, NamedScene> {
  const names = new Map<string, string>();
  const scenes = new Map<string, NamedScene>();
  const known = new Set<number>();
  for (const { disc: number } of DISC_STORY) {
    const disc = new Disc(source, number);
    for (const [id, field] of loadFields(disc)) {
      if (known.has(id) || DEBUG_FIELD.test(field.name)) continue;
      known.add(id);
      const scene = loadScene(disc, field);
      if (!scene) continue;
      const picture = createHash('md5').update(scene.pixels).digest('hex');
      const first = scenes.get(names.get(picture) ?? '');
      if (first) {
        first.fields.push(id);
        addOnce(first.points, scene.points);
        addOnce(first.exits, scene.exits);
      } else {
        names.set(picture, field.name);
        scenes.set(field.name, { ...scene, fields: [id] });
      }
    }
  }
  return scenes;
}
