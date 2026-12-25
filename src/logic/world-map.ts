import { type DrawPoint, drawPoint, type Position } from './draw-points';
import {
  parseEntry,
  REGIONS,
  type Region,
  ZONES,
  type Zone,
  zoneOf,
} from './zones';

/** The size of the image of the map, and of the squares that the game uses. */
export const MAP_SIZE: Position = [2048, 1536];
export const MAP_TILES: Position = [128, 96];
const TILE = 16;
const CELL = 64;
const COLUMNS = 32;

/** The middle of the square with a draw point. */
export const positionOfTile = ([x, y]: Position): Position => [
  (x + 0.5) * TILE,
  (y + 0.5) * TILE,
];

const cellAt = ([x, y]: Position) =>
  x < 0 || y < 0 || x >= MAP_SIZE[0] || y >= MAP_SIZE[1]
    ? -1
    : Math.floor(y / CELL) * COLUMNS + Math.floor(x / CELL);

const ownersOf = <T extends { cells?: number[] }>(entries: T[]) =>
  new Map(
    entries.flatMap((entry) =>
      (entry.cells ?? []).map((cell) => [cell, entry] as const),
    ),
  );
const zones = ownersOf<Zone>(ZONES);
const regions = ownersOf<Region>(REGIONS);
export const zoneAt = (position: Position) => zones.get(cellAt(position));
export const regionAt = (position: Position) => regions.get(cellAt(position));

/** The SVG paths of the area and of the border of a group of squares. */
export const pathsOf = (cells: number[]) => {
  const own = new Set(cells);
  let fill = '';
  let edge = '';
  for (const cell of cells) {
    const column = cell % COLUMNS;
    const [x, y] = [column * CELL, Math.floor(cell / COLUMNS) * CELL];
    fill += `M${x} ${y}h${CELL}v${CELL}h-${CELL}z`;
    if (!own.has(cell - COLUMNS)) edge += `M${x} ${y}h${CELL}`;
    if (!own.has(cell + COLUMNS)) edge += `M${x} ${y + CELL}h${CELL}`;
    if (column === 0 || !own.has(cell - 1)) edge += `M${x} ${y}v${CELL}`;
    if (column === COLUMNS - 1 || !own.has(cell + 1))
      edge += `M${x + CELL} ${y}v${CELL}`;
  }
  return { fill, edge };
};

/** The middle and the size of the smallest rectangle around a group of squares. */
export const boundsOf = (cells: number[]) => {
  const columns = cells.map((cell) => cell % COLUMNS);
  const rows = cells.map((cell) => Math.floor(cell / COLUMNS));
  const axis = (values: number[]) => {
    const low = Math.min(...values) * CELL;
    const high = (Math.max(...values) + 1) * CELL;
    return { low, high };
  };
  return { x: axis(columns), y: axis(rows) };
};

export interface Square {
  position: Position;
  points: DrawPoint[];
}

/** The draw points of the map, together if they share a square. */
export const squaresOf = (ids: number[]): Square[] =>
  [
    ...Map.groupBy(
      ids.map(drawPoint).filter(({ tile }) => tile),
      ({ tile }) => String(tile),
    ).values(),
  ].map((points) => ({
    position: positionOfTile(points[0].tile as Position),
    points,
  }));

/** The place of an entry of a link such as "zone-93" on the map. */
export const positionOfEntry = (name: string): Position | undefined => {
  const entry = parseEntry(name);
  if (!entry) return undefined;
  if (entry.kind === 'zone') return zoneOf(entry.id).center;
  const { tile, zone } = drawPoint(entry.id);
  return tile ? positionOfTile(tile) : zoneOf(zone).center;
};

const TINTS = 6;
/** Regions that touch have different tints. */
export const REGION_TINTS = (() => {
  const tints = new Map<number, number>();
  for (const { id, cells } of REGIONS) {
    const near = new Set(
      cells.flatMap((cell) =>
        [-1, 0, 1].flatMap((row) =>
          [-1, 0, 1].map((column) =>
            tints.get(regions.get(cell + row * COLUMNS + column)?.id ?? -1),
          ),
        ),
      ),
    );
    const used = [...tints.values()];
    const uses = (tint: number) =>
      used.filter((other) => other === tint).length;
    const free = Array.from({ length: TINTS }, (_, tint) => tint)
      .filter((tint) => !near.has(tint))
      .sort((a, b) => uses(a) - uses(b));
    tints.set(id, free[0] ?? 0);
  }
  return tints;
})();
