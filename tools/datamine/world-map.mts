// Draw the map of the world from its 3D model, and find the ground, the towns and the entrances.
import type { Disc } from './disc.mts';
import { readWords } from './field.mts';
import { rgbaOf } from './images.mts';
import { modelSector } from './world.mts';

const SEGMENT_SIZE = 0x9000;
const SEGMENT_SECTORS = SEGMENT_SIZE / 2048;
export const MAP_COLUMNS = 32;
export const MAP_ROWS = 24;
const BLOCKS = 16;
const BLOCKS_PER_SIDE = 4;
const BLOCK_UNITS = 2048;
export const SEGMENT_UNITS = BLOCKS_PER_SIDE * BLOCK_UNITS;
const FACE_SIZE = 16;
const VERTEX_SIZE = 8;
const TOWN_FLAG = 8;

const TEXTURE_SECTION = 37;
const FIRST_TEXTURE = 148;
const TEXTURE_SIZE = 17444;
const TEXTURE_COUNT = 9;
const ROAD_SECTION = 38;
const ROAD_COUNT = 13;
/** The position in the video memory from which the coordinates of the roads start, in words and rows. */
const ROAD_PAGE = [832, 256];
const ATLAS_WIDTH = 256;
const WORD_PIXELS = 4;
/**
 * The atlas has the first 8 textures, with two pictures of the ground each, then the beaches and the roads.
 * A picture has 16 squares, each with its palette. Its coordinates have two times its size.
 */
const PICTURE_SIZE = 128;
const PICTURE_COLUMNS = 2;
const PICTURE_PALETTES = 16;
const SQUARE_SIZE = 32;
const SQUARE_COLUMNS = PICTURE_SIZE / SQUARE_SIZE;
const BEACH_ROW = 1024;
const ROAD_ROW = 1280;
const ATLAS_HEIGHT = 1344;
/** The materials are the palettes of the ground, then those of the beaches and of the roads. */
const BEACH_MATERIAL = 256;
const ROAD_MATERIAL = 272;
const MATERIALS = ROAD_MATERIAL + ROAD_COUNT;
const ROAD_FLAG = 0x20;
const BEACH_FLAG = 0x40;
const COLORS_PER_PALETTE = 16;

const SEA = [18, 36, 52];
const COAST = [28, 56, 78];
const NO_GROUND = 255;
const DEEP_SEA_GROUND = 34;
const COAST_GROUNDS = [32, 33];
/** The game shows the map with light, which the textures do not have. */
const BRIGHTNESS = 1.45;

/** The map is drawn at two times its size, and each point is the average of four. */
const SAMPLES = 2;
export const BLOCK_PIXELS = 16;
export const MAP_WIDTH = MAP_COLUMNS * BLOCKS_PER_SIDE * BLOCK_PIXELS;
export const MAP_HEIGHT = MAP_ROWS * BLOCKS_PER_SIDE * BLOCK_PIXELS;
const SEGMENT_PIXELS = BLOCKS_PER_SIDE * BLOCK_PIXELS;

interface Vertex {
  x: number;
  y: number;
  height: number;
  u: number;
  v: number;
}
interface Face {
  corners: [Vertex, Vertex, Vertex];
  material: number;
  ground: number;
  isTown: boolean;
  /** One flag for each vehicle that can go on it. */
  vehicles: number;
}

/** Return the triangles of a segment. Their positions are in the units of the segment. */
export function* facesOf(segment: Buffer): Generator<Face> {
  for (let block = 0; block < BLOCKS; block++) {
    const start = segment.readUInt32LE(4 + 4 * block);
    const count = segment[start];
    const vertices = start + 4 + FACE_SIZE * count;
    const left = (block % BLOCKS_PER_SIDE) * BLOCK_UNITS;
    const top = Math.floor(block / BLOCKS_PER_SIDE) * BLOCK_UNITS;
    for (let i = 0; i < count; i++) {
      const face = segment.subarray(start + 4 + FACE_SIZE * i);
      const corner = (index: number): Vertex => {
        const at = vertices + VERTEX_SIZE * face[index];
        return {
          x: left + segment.readInt16LE(at),
          y: top - segment.readInt16LE(at + 4),
          height: -segment.readInt16LE(at + 2),
          u: face[6 + 2 * index],
          v: face[7 + 2 * index],
        };
      };
      yield {
        corners: [corner(0), corner(1), corner(2)],
        material: materialOf(face[12], face[14]),
        ground: face[13],
        isTown: (face[14] & TOWN_FLAG) > 0,
        vehicles: face[15],
      };
    }
  }
}

export const readSegment = (disc: Disc, number: number) =>
  disc.read(modelSector(disc) + SEGMENT_SECTORS * number, SEGMENT_SIZE);

const materialOf = (texture: number, flags: number) => {
  if (flags & ROAD_FLAG) return ROAD_MATERIAL + texture;
  if (flags & BEACH_FLAG) return BEACH_MATERIAL + texture;
  return texture;
};

/** The place in the atlas of the coordinates of a triangle. */
function texelOf(material: number, u: number, v: number): [number, number] {
  if (material >= ROAD_MATERIAL) return [u, ROAD_ROW + v];
  if (material >= BEACH_MATERIAL) return [u, BEACH_ROW + v];
  const picture = Math.floor(material / PICTURE_PALETTES);
  const square = material % PICTURE_PALETTES;
  const inSquare = (value: number, number: number) =>
    Math.min(
      (number + 1) * SQUARE_SIZE - 1,
      Math.max(number * SQUARE_SIZE, value / 2),
    );
  return [
    (picture % PICTURE_COLUMNS) * PICTURE_SIZE +
      inSquare(u, square % SQUARE_COLUMNS),
    Math.floor(picture / PICTURE_COLUMNS) * PICTURE_SIZE +
      inSquare(v, Math.floor(square / SQUARE_COLUMNS)),
  ];
}

interface Atlas {
  /** The number of a color for each point. */
  indexes: Uint8Array;
  /** The colors of each material. */
  palettes: Buffer;
}

/** A texture in the format TIM of the console, with 16 colors for each palette. */
function readTexture(section: Buffer, start: number) {
  const image = start + 8 + section.readUInt32LE(start + 8);
  const [x, y, words, height] = readWords(section, image + 4, 4);
  const width = words * WORD_PIXELS;
  return {
    x,
    y,
    width,
    height,
    palettes: section.subarray(start + 20, image),
    indexAt: (pixel: number) =>
      (section[image + 12 + (pixel >> 1)] >> (pixel & 1 ? 4 : 0)) & 15,
  };
}

function readAtlas(sections: Buffer[]): Atlas {
  const indexes = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT);
  const palettes = Buffer.alloc(MATERIALS * COLORS_PER_PALETTE * 4);
  const add = (
    { width, height, palettes: own, indexAt }: ReturnType<typeof readTexture>,
    left: number,
    top: number,
    material: number,
  ) => {
    for (let i = 0; i < width * height; i++)
      indexes[
        (top + Math.floor(i / width)) * ATLAS_WIDTH + left + (i % width)
      ] = indexAt(i);
    colorsOf(own).copy(palettes, material * COLORS_PER_PALETTE * 4);
  };
  for (let i = 0; i < TEXTURE_COUNT; i++) {
    const start = FIRST_TEXTURE + TEXTURE_SIZE * i;
    const texture = readTexture(sections[TEXTURE_SECTION], start);
    const material = i * PICTURE_COLUMNS * PICTURE_PALETTES;
    add(texture, 0, i * PICTURE_SIZE, material);
  }
  const roads = sections[ROAD_SECTION];
  for (let i = 0; i < ROAD_COUNT; i++) {
    const texture = readTexture(roads, roads.readUInt32LE(4 * i));
    const [left, top] = ROAD_PAGE;
    const x = (texture.x - left) * WORD_PIXELS;
    add(texture, x, ROAD_ROW + texture.y - top, ROAD_MATERIAL + i);
  }
  return { indexes, palettes };
}

const colorsOf = (palettes: Buffer) =>
  Buffer.from(
    readWords(palettes, 0, palettes.length / 2).flatMap((color) =>
      rgbaOf(color),
    ),
  );

/** Call the function for each point of the triangle, with the weights of the second and third corners. */
function eachPoint(
  [a, b, c]: { x: number; y: number }[],
  width: number,
  height: number,
  paint: (x: number, y: number, second: number, third: number) => void,
) {
  const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
  if (!area) return;
  const xs = [a.x, b.x, c.x];
  const ys = [a.y, b.y, c.y];
  const margin = -0.001;
  const lastX = Math.min(width - 1, Math.ceil(Math.max(...xs)));
  const lastY = Math.min(height - 1, Math.ceil(Math.max(...ys)));
  for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= lastY; y++)
    for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= lastX; x++) {
      const dx = x + 0.5 - a.x;
      const dy = y + 0.5 - a.y;
      const second = (dx * (c.y - a.y) - (c.x - a.x) * dy) / area;
      const third = ((b.x - a.x) * dy - dx * (b.y - a.y)) / area;
      if (second >= margin && third >= margin && second + third <= 1 - margin)
        paint(x, y, second, third);
    }
}

export interface Terrain {
  /** The RGBA pixels of the map. */
  pixels: Buffer;
  /** 1 for each point of the map with land. */
  land: Uint8Array;
}

export function drawTerrain(disc: Disc, sections: Buffer[]): Terrain {
  const { indexes, palettes } = readAtlas(sections);
  const width = MAP_WIDTH * SAMPLES;
  const height = MAP_HEIGHT * SAMPLES;
  const scale = (SEGMENT_PIXELS * SAMPLES) / SEGMENT_UNITS;
  const colors = Buffer.alloc(width * height * 4);
  const grounds = new Uint8Array(width * height).fill(NO_GROUND);
  const heights = new Float32Array(width * height).fill(
    Number.NEGATIVE_INFINITY,
  );
  for (let number = 0; number < MAP_COLUMNS * MAP_ROWS; number++) {
    const left = (number % MAP_COLUMNS) * SEGMENT_PIXELS * SAMPLES;
    const top = Math.floor(number / MAP_COLUMNS) * SEGMENT_PIXELS * SAMPLES;
    for (const { corners, ground, material } of facesOf(
      readSegment(disc, number),
    )) {
      const [a, b, c] = corners;
      const placed = corners.map(({ x, y }) => ({
        x: left + x * scale,
        y: top + y * scale,
      }));
      eachPoint(placed, width, height, (x, y, second, third) => {
        const between = (key: 'height' | 'u' | 'v') =>
          a[key] + second * (b[key] - a[key]) + third * (c[key] - a[key]);
        const at = y * width + x;
        const level = between('height');
        if (level < heights[at]) return;
        const [u, v] = texelOf(material, between('u'), between('v'));
        const index = indexes[Math.floor(v) * ATLAS_WIDTH + Math.floor(u)];
        const color = 4 * (material * COLORS_PER_PALETTE + index);
        if (!palettes[color + 3]) return;
        heights[at] = level;
        grounds[at] = ground;
        palettes.copy(colors, 4 * at, color, color + 4);
      });
    }
  }
  return reduce(colors, grounds, width);
}

function reduce(colors: Buffer, grounds: Uint8Array, width: number): Terrain {
  const pixels = Buffer.alloc(MAP_WIDTH * MAP_HEIGHT * 4);
  const land = new Uint8Array(MAP_WIDTH * MAP_HEIGHT);
  const samples = [0, 1, width, width + 1];
  for (let y = 0; y < MAP_HEIGHT; y++)
    for (let x = 0; x < MAP_WIDTH; x++) {
      const first = SAMPLES * (y * width + x);
      const sum = [0, 0, 0];
      let water = 0;
      for (const sample of samples) {
        const at = first + sample;
        const ground = grounds[at];
        const isSea = ground === DEEP_SEA_GROUND || ground === NO_GROUND;
        const isCoast = COAST_GROUNDS.includes(ground);
        if (isSea || isCoast) water++;
        for (const i of sum.keys())
          sum[i] += isSea
            ? SEA[i]
            : isCoast
              ? COAST[i]
              : Math.min(255, colors[4 * at + i] * BRIGHTNESS);
      }
      const at = y * MAP_WIDTH + x;
      pixels.set([...sum.map((value) => value / samples.length), 255], 4 * at);
      land[at] = water > 2 ? 0 : 1;
    }
  return { pixels, land };
}

export interface Area {
  id: number;
  cells: number[];
  /** The middle of the land, on the image of the map. */
  center: { x: number; y: number };
}

/** The cells of the map that have the same number in a table, for example the names of the places. */
export function areasOf(table: Buffer, land: Uint8Array): Area[] {
  const cells = Array.from(
    { length: MAP_COLUMNS * MAP_ROWS },
    (_, cell) => cell,
  );
  return [...new Set(cells.map((cell) => table[cell]))].map((id) => {
    const own = cells.filter((cell) => table[cell] === id);
    const points = own.flatMap((cell) => landOf(cell, land));
    const middle = (axis: 'x' | 'y') =>
      Math.round(
        points.reduce((sum, point) => sum + point[axis], 0) / points.length,
      );
    return { id, cells: own, center: { x: middle('x'), y: middle('y') } };
  });
}

function landOf(cell: number, land: Uint8Array) {
  const left = (cell % MAP_COLUMNS) * SEGMENT_PIXELS;
  const top = Math.floor(cell / MAP_COLUMNS) * SEGMENT_PIXELS;
  const points: { x: number; y: number }[] = [];
  for (let y = top; y < top + SEGMENT_PIXELS; y += 2)
    for (let x = left; x < left + SEGMENT_PIXELS; x += 2)
      if (land[y * MAP_WIDTH + x]) points.push({ x, y });
  return points;
}

const ENTRANCE_SCRIPTS = 7;
const SEGMENT = 0xff06;
const WARP = 0xff08;
const END = 0xff05;
const RETURN = 0xff16;
/** A part of a segment, in the units of the disc. */
type Box = Record<'x' | 'y', [low: number, high: number]>;
/** The conditions of a script for the position in the segment: the axis and the end of the box. */
const LIMITS: Record<number, ['x' | 'y', 0 | 1]> = {
  65295: ['x', 1],
  65296: ['y', 1],
  65297: ['x', 0],
  65298: ['y', 0],
};
const wholeSegment = (): Box => ({
  x: [0, SEGMENT_UNITS],
  y: [0, SEGMENT_UNITS],
});

export interface MapEntrance {
  segment: number;
  field: number;
  x: number;
  y: number;
  /** The segment has no model of a town, so the position is the middle of the place of the entrance. */
  isApproximate: boolean;
}

/** Return the entrances to the fields that the player walks through, with their position on the map. */
export function mapEntrances(
  disc: Disc,
  sections: Buffer[],
  fields: number[],
): MapEntrance[] {
  const section = sections[ENTRANCE_SCRIPTS];
  const found = new Map<
    string,
    { segment: number; field: number; places: Box[] }
  >();
  for (let i = 0; section.readUInt32LE(i); i += 4) {
    let segment = 0;
    let place = wholeSegment();
    let at = section.readUInt32LE(i);
    for (; at < section.length - 3; at += 4) {
      const [opcode, value] = readWords(section, at, 2);
      if (opcode === RETURN) break;
      if (opcode === SEGMENT) segment = value;
      if (opcode === END) place = wholeSegment();
      const [axis, end] = LIMITS[opcode] ?? [];
      if (axis && end !== undefined) place[axis][end] = value;
      if (opcode === WARP && value < fields.length) {
        const field = fields[value];
        const key = `${segment} ${field}`;
        const { places } = found.get(key) ?? { places: [] };
        found.set(key, { segment, field, places: [...places, place] });
      }
    }
  }
  return [...found.values()].map(({ segment, field, places }) => ({
    segment,
    field,
    ...townPosition(disc, segment, places),
  }));
}

const isInside = ({ x, y }: Box, corner: Vertex) =>
  corner.x >= x[0] && corner.x <= x[1] && corner.y >= y[0] && corner.y <= y[1];

/**
 * The middle of the models of towns in a segment, on the image of the map. A segment can have the models of
 * two entrances, so only the ones in the places of the entrance count.
 */
function townPosition(disc: Disc, segment: number, places: Box[]) {
  const corners = [...facesOf(readSegment(disc, segment))]
    .filter(
      ({ isTown, corners }) =>
        isTown &&
        corners.some((corner) =>
          places.some((place) => isInside(place, corner)),
        ),
    )
    .flatMap(({ corners }) => corners);
  const middle = (axis: 'x' | 'y') =>
    corners.length
      ? corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length
      : places.reduce(
          (sum, place) => sum + place[axis][0] + place[axis][1],
          0,
        ) /
        (2 * places.length);
  const scale = SEGMENT_PIXELS / SEGMENT_UNITS;
  const left = (segment % MAP_COLUMNS) * SEGMENT_PIXELS;
  const top = Math.floor(segment / MAP_COLUMNS) * SEGMENT_PIXELS;
  return {
    x: Math.round(left + middle('x') * scale),
    y: Math.round(top + middle('y') * scale),
    isApproximate: !corners.length,
  };
}

const CHUNK_SEGMENTS = 4;
const CHUNK_COLUMNS = MAP_COLUMNS / CHUNK_SEGMENTS;
const CHUNKS = CHUNK_COLUMNS * (MAP_ROWS / CHUNK_SEGMENTS);
/** The coast has one color, as on the drawn map. No triangle of the disc uses this material. */
const COAST_MATERIAL = 300;
const HEIGHT_STEP = 8;
const HEIGHT_COLUMNS = MAP_WIDTH / HEIGHT_STEP;
const HEIGHT_ROWS = MAP_HEIGHT / HEIGHT_STEP;
export const UNITS_PER_PIXEL = SEGMENT_UNITS / SEGMENT_PIXELS;
/** The heights are bytes, so the unit is a part of a pixel of the map. */
const HEIGHT_UNITS = 12;

/**
 * The model in the parts that the site loads (terrain-viewer.ts). A part has, for all the corners of
 * its triangles: x, y and height in the units of the disc and the material as 16-bit numbers, then u and v.
 */
export function terrain(disc: Disc, sections: Buffer[]) {
  const parts = Array.from({ length: CHUNKS }, () => ({
    positions: [[], [], []] as number[][],
    details: [[], []] as number[][],
    materials: [] as number[],
  }));
  const heights = new Float32Array(HEIGHT_COLUMNS * HEIGHT_ROWS);
  for (let number = 0; number < MAP_COLUMNS * MAP_ROWS; number++) {
    const column = number % MAP_COLUMNS;
    const row = Math.floor(number / MAP_COLUMNS);
    const part =
      parts[
        Math.floor(row / CHUNK_SEGMENTS) * CHUNK_COLUMNS +
          Math.floor(column / CHUNK_SEGMENTS)
      ];
    const left = (column % CHUNK_SEGMENTS) * SEGMENT_UNITS;
    const top = (row % CHUNK_SEGMENTS) * SEGMENT_UNITS;
    for (const face of facesOf(readSegment(disc, number))) {
      const { corners, ground, material } = face;
      if (ground === DEEP_SEA_GROUND) continue;
      const isCoast = COAST_GROUNDS.includes(ground);
      for (const { x, y, height, u, v } of corners) {
        for (const [i, value] of [left + x, top + y, height].entries())
          part.positions[i].push(value);
        part.details[0].push(u);
        part.details[1].push(v);
        part.materials.push(isCoast ? COAST_MATERIAL : material);
      }
      const [a, b, c] = corners;
      const scale = 1 / UNITS_PER_PIXEL / HEIGHT_STEP;
      const cellsPerSegment = SEGMENT_PIXELS / HEIGHT_STEP;
      eachPoint(
        corners.map((corner) => ({
          x: column * cellsPerSegment + corner.x * scale,
          y: row * cellsPerSegment + corner.y * scale,
        })),
        HEIGHT_COLUMNS,
        HEIGHT_ROWS,
        (x, y, second, third) => {
          const height =
            a.height +
            second * (b.height - a.height) +
            third * (c.height - a.height);
          const at = y * HEIGHT_COLUMNS + x;
          heights[at] = Math.max(heights[at], height / UNITS_PER_PIXEL);
        },
      );
    }
  }
  const { indexes, palettes } = readAtlas(sections);
  return {
    chunks: parts.map(({ positions, details, materials }) =>
      Buffer.concat([
        Buffer.from(Int32Array.of(positions[0].length).buffer),
        ...[...positions, materials].map(
          // The negative heights keep their bits, and the site reads them as signed numbers.
          (values) => Buffer.from(Uint16Array.from(values).buffer),
        ),
        ...details.map((values) => Buffer.from(values)),
      ]),
    ),
    indexes,
    palettes,
    heights: Uint8Array.from(heights, (height) =>
      Math.round(height * HEIGHT_UNITS),
    ),
    heightAt: (x: number, y: number) =>
      heights[
        Math.floor(y / HEIGHT_STEP) * HEIGHT_COLUMNS +
          Math.floor(x / HEIGHT_STEP)
      ],
  };
}
