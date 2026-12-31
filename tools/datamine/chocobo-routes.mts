// Find the shortest way of a chocobo from the forests to the Sanctuary, on the 3D model of the world. See the README for the proof.
import type { Disc } from './disc.mts';
import {
  facesOf,
  MAP_COLUMNS,
  MAP_HEIGHT,
  MAP_ROWS,
  MAP_WIDTH,
  type MapEntrance,
  readSegment,
  SEGMENT_UNITS,
  UNITS_PER_PIXEL,
} from './world-map.mts';

export type Point = [x: number, y: number];

/** The fields of the forests. */
const STARTS = {
  beginner: 287,
  basics: 288,
  roaming: 289,
  solitude: 292,
  fun: 293,
  enclosed: 291,
};
const SANCTUARY = 290;

const CHOCOBO_FLAG = 0x10;
/** The vehicles go from one of these grounds to a different one only if the step is not high. The others are the forests. */
const FIRST_OPEN_GROUND = 6;
const HIGHEST_STEP = 200;

const CELL_UNITS = 64;
const CELLS_PER_PIXEL = UNITS_PER_PIXEL / CELL_UNITS;
const COLUMNS = MAP_WIDTH * CELLS_PER_PIXEL;
const ROWS = MAP_HEIGHT * CELLS_PER_PIXEL;
const CELLS = COLUMNS * ROWS;
/** A bridge and the ground below it are two floors. */
const FLOORS = 3;

/** Near the obstacles the way is longer, so the line stays in the middle of the narrow passages. */
const WIDE_ENOUGH = 10;
const NARROW_COST = 0.25;
const NEIGHBORS = [-1, 0, 1].flatMap((y) =>
  [-1, 0, 1].flatMap((x) => (x || y ? [[x, y, Math.sqrt(x * x + y * y)]] : [])),
);

/** The distance between the points of the line, in pixels. */
const POINT_DISTANCE = 10;
const SMOOTHING = 4 * CELLS_PER_PIXEL;

const cellOf = ([x, y]: Point) =>
  Math.floor(y * CELLS_PER_PIXEL) * COLUMNS + Math.floor(x * CELLS_PER_PIXEL);
const placeOf = (cell: number): Point => [
  ((cell % COLUMNS) + 0.5) / CELLS_PER_PIXEL,
  (Math.floor(cell / COLUMNS) + 0.5) / CELLS_PER_PIXEL,
];

/** The walls are thinner than a cell. This is the distance between the examined points of their sides, in cells. */
const WALL_STEP = 1 / 16;

/** The height and the kind of the ground of the cells on which a chocobo can walk. */
function readGround(disc: Disc) {
  const heights = new Float32Array(CELLS * FLOORS).fill(Number.NaN);
  const grounds = new Uint8Array(CELLS * FLOORS);
  /** The lowest and the highest points of the walls in a cell. */
  const walls = new Map<number, [low: number, high: number][]>();
  const addWall = (...corners: { x: number; y: number; height: number }[]) => {
    const heightsOfWall = corners.map(({ height }) => height);
    const range: [number, number] = [
      Math.min(...heightsOfWall),
      Math.max(...heightsOfWall),
    ];
    const cells = new Set<number>();
    for (const [i, from] of corners.entries()) {
      const to = corners[(i + 1) % corners.length];
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const count = Math.ceil(Math.hypot(dx, dy) / WALL_STEP) || 1;
      for (let step = 0; step <= count; step++) {
        const x = Math.floor(from.x + (dx * step) / count);
        const y = Math.floor(from.y + (dy * step) / count);
        if (x >= 0 && y >= 0 && x < COLUMNS && y < ROWS)
          cells.add(y * COLUMNS + x);
      }
    }
    for (const cell of cells) {
      const ranges = walls.get(cell);
      if (ranges) ranges.push(range);
      else walls.set(cell, [range]);
    }
  };
  for (let row = 0; row < MAP_ROWS; row++)
    for (let column = 0; column < MAP_COLUMNS; column++)
      for (const { corners, vehicles, ground } of facesOf(
        readSegment(disc, row * MAP_COLUMNS + column),
      )) {
        const [a, b, c] = corners.map(({ x, y, height }) => ({
          x: (column * SEGMENT_UNITS + x) / CELL_UNITS,
          y: (row * SEGMENT_UNITS + y) / CELL_UNITS,
          height,
        }));
        if (!(vehicles & CHOCOBO_FLAG)) {
          addWall(a, b, c);
          continue;
        }
        const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
        if (!area) continue;
        const range = (axis: 'x' | 'y', size: number) => {
          const values = [a[axis], b[axis], c[axis]];
          return [
            Math.max(0, Math.ceil(Math.min(...values) - 0.5)),
            Math.min(size - 1, Math.floor(Math.max(...values) - 0.5)),
          ];
        };
        const [top, bottom] = range('y', ROWS);
        const [left, right] = range('x', COLUMNS);
        for (let y = top; y <= bottom; y++)
          for (let x = left; x <= right; x++) {
            const [dx, dy] = [x + 0.5 - a.x, y + 0.5 - a.y];
            const u = (dx * (c.y - a.y) - (c.x - a.x) * dy) / area;
            const v = ((b.x - a.x) * dy - dx * (b.y - a.y)) / area;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const at = (y * COLUMNS + x) * FLOORS;
            const floor = [0, 1, 2].find((i) => Number.isNaN(heights[at + i]));
            if (floor === undefined) continue;
            heights[at + floor] =
              a.height + u * (b.height - a.height) + v * (c.height - a.height);
            grounds[at + floor] = ground;
          }
      }
  // A wall closes the floors of its cells, but not a floor above or below it.
  for (const [cell, ranges] of walls) {
    const at = cell * FLOORS;
    const open = [0, 1, 2]
      .map((i) => ({ height: heights[at + i], ground: grounds[at + i] }))
      .filter(
        ({ height }) =>
          !Number.isNaN(height) &&
          !ranges.some(([low, high]) => height >= low && height <= high),
      );
    for (let i = 0; i < FLOORS; i++) {
      heights[at + i] = open[i]?.height ?? Number.NaN;
      grounds[at + i] = open[i]?.ground ?? 0;
    }
  }
  return { heights, grounds };
}

/** The number of cells to the nearest one on which a chocobo cannot walk, up to WIDE_ENOUGH. */
function readWidths(heights: Float32Array) {
  const widths = new Uint8Array(CELLS).fill(WIDE_ENOUGH);
  let edge: number[] = [];
  for (let cell = 0; cell < CELLS; cell++)
    if (Number.isNaN(heights[cell * FLOORS])) {
      widths[cell] = 0;
      edge.push(cell);
    }
  for (let distance = 1; distance < WIDE_ENOUGH; distance++) {
    const next: number[] = [];
    for (const cell of edge)
      for (const [dx, dy] of NEIGHBORS) {
        const near = neighborOf(cell, dx, dy);
        if (near < 0 || widths[near] <= distance) continue;
        widths[near] = distance;
        next.push(near);
      }
    edge = next;
  }
  return widths;
}

function neighborOf(cell: number, dx: number, dy: number) {
  const x = (cell % COLUMNS) + dx;
  const y = Math.floor(cell / COLUMNS) + dy;
  return x < 0 || y < 0 || x >= COLUMNS || y >= ROWS ? -1 : y * COLUMNS + x;
}

/** Return, for each floor of each cell, the next one on the way to the target. */
function waysTo(target: number, disc: Disc) {
  const { heights, grounds } = readGround(disc);
  const widths = readWidths(heights);
  const isGround = (cell: number) => widths[cell] > 0;
  const costs = new Float64Array(CELLS * FLOORS).fill(Number.POSITIVE_INFINITY);
  const next = new Int32Array(CELLS * FLOORS).fill(-1);
  /** The floors to examine, by the whole part of their cost. */
  const queue: number[][] = [];
  const add = (node: number, cost: number, from: number) => {
    if (cost >= costs[node]) return;
    costs[node] = cost;
    next[node] = from;
    const at = Math.floor(cost);
    queue[at] ??= [];
    queue[at].push(node);
  };
  add(target * FLOORS, 0, -1);
  for (let cost = 0; cost < queue.length; cost++) {
    const nodes = queue[cost] ?? [];
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (Math.floor(costs[node]) !== cost) continue;
      for (const [dx, dy, length] of NEIGHBORS) {
        const near = neighborOf(Math.floor(node / FLOORS), dx, dy);
        if (near < 0) continue;
        // The way does not go between two closed cells that touch at a corner.
        const cell = Math.floor(node / FLOORS);
        if (dx && dy && !isGround(cell + dx) && !isGround(cell + dy * COLUMNS))
          continue;
        const price = length * (1 + NARROW_COST * (WIDE_ENOUGH - widths[near]));
        for (let floor = 0; floor < FLOORS; floor++) {
          const other = near * FLOORS + floor;
          if (Number.isNaN(heights[other])) break;
          const isOpen =
            grounds[node] >= FIRST_OPEN_GROUND &&
            grounds[other] >= FIRST_OPEN_GROUND;
          const step = Math.abs(heights[other] - heights[node]);
          if (isOpen && step >= HIGHEST_STEP) continue;
          add(other, costs[node] + price, node);
        }
      }
    }
    delete queue[cost];
  }
  return { next, isGround };
}

/** If the straight line between two points does not touch the closed ground. */
function isClear(
  [ax, ay]: Point,
  [bx, by]: Point,
  isGround: (cell: number) => boolean,
) {
  const length = Math.hypot(bx - ax, by - ay) * CELLS_PER_PIXEL;
  const count = Math.ceil(length / WALL_STEP) || 1;
  for (let i = 0; i <= count; i++) {
    const x = ax + ((bx - ax) * i) / count;
    const y = ay + ((by - ay) * i) / count;
    if (!isGround(cellOf([x, y]))) return false;
  }
  return true;
}

/** Return a smooth line with few points. Near the walls, the line is less smooth. */
function lineOf(places: Point[], isGround: (cell: number) => boolean) {
  const smooth = (i: number, size: number): Point => {
    if (!size) return places[i];
    const near = places.slice(Math.max(0, i - size), i + size + 1);
    const middle = (axis: 0 | 1) =>
      Math.round(
        near.reduce((sum, place) => sum + place[axis], 0) / near.length,
      );
    return [middle(0), middle(1)];
  };
  const points: Point[] = [];
  let clear = places[0];
  for (let i = 0; i < places.length; i++) {
    const nextTo = (from: Point) =>
      [SMOOTHING, SMOOTHING / 2, SMOOTHING / 4, 0]
        .map((size) => smooth(i, size))
        .find((point) => isClear(from, point, isGround));
    let point = nextTo(points.at(-1) ?? places[0]);
    if (!point) {
      points.push(clear);
      point = nextTo(clear);
    }
    if (!point) throw new Error(`A chocobo cannot go to ${places[i]}`);
    clear = point;
    const last = points.at(-1);
    if (
      !last ||
      Math.hypot(point[0] - last[0], point[1] - last[1]) >= POINT_DISTANCE
    )
      points.push(point);
  }
  return points;
}

/** Return the points of the way from each forest. The points that two ways share are the same. */
export function chocoboRoutes(
  disc: Disc,
  entrances: MapEntrance[],
): Record<string, Point[]> {
  const cellOfField = (field: number) => {
    const entrance = entrances.find((other) => other.field === field);
    if (!entrance) throw new Error(`The map does not have the field ${field}`);
    return cellOf([entrance.x, entrance.y]);
  };
  const { next, isGround } = waysTo(cellOfField(SANCTUARY), disc);
  return Object.fromEntries(
    Object.entries(STARTS).map(([name, field]) => {
      const cells: number[] = [];
      let node = cellOfField(field) * FLOORS;
      for (; node >= 0; node = next[node])
        cells.push(Math.floor(node / FLOORS));
      cells.reverse();
      if (cells[0] !== cellOfField(SANCTUARY))
        throw new Error(`There is no way from the field ${field}`);
      return [name, lineOf(cells.map(placeOf), isGround).reverse()];
    }),
  );
}
