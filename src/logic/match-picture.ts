/**
 * Reads a match from a picture of the card game. The positions are the pixels of the game, whose screen has
 * 384 x 224, and the picture can show this screen in perspective.
 */
import { Element } from '@/models/element';
import type { Owner } from './arena';
import { CARDS } from './cards';

export interface Picture {
  width: number;
  height: number;
  /** Four bytes for each pixel: red, green, blue and alpha. */
  data: Uint8ClampedArray;
}
export type Point = [x: number, y: number];
/** Top left, top right, bottom right and bottom left. */
export type Corners = [Point, Point, Point, Point];

/** A shape of the game. Only the pixels of the mask are compared. */
export interface Shape {
  width: number;
  height: number;
  values: Float32Array;
  mask: Uint8Array;
}
export interface Symbols {
  /** For each card, the points of its 64 x 64 without a drawing: only the background of its owner. */
  backgrounds: Uint8Array[];
  /** The numbers 1 to 10 of each version of the game. */
  fonts: Shape[][];
  back: Shape;
  marks: { value: 1 | -1; shape: Shape }[];
  elements: { element: Element; frames: Picture[] }[];
  /** The center of each cell of the empty board. */
  cells: Picture[];
}

export interface FoundCard {
  id: number;
  owner: Owner;
  /** From 0 to 1. */
  score: number;
}
export interface FoundCell {
  card?: FoundCard;
  element?: Element;
  /** The change of the numbers of the card by the element of the cell. */
  mark?: 1 | -1;
}
export interface FoundMatch {
  corners: Corners;
  cells: FoundCell[];
  /** From the bottom to the top. Null is a card face down. */
  hands: Record<Owner, (FoundCard | null)[]>;
  turn?: Owner;
}

const WIDTH = 384;
const HEIGHT = 224;
const CARD = 64;
const HAND_SIZE = 5;
const BOARD: Point = [96, 16];
/** The game moves the selected card of a hand to the board. */
const HAND_COLUMNS: Record<Owner, [usual: number, selected: number]> = {
  player: [300, 288],
  rival: [20, 32],
};
const LAST_IN_HAND = 144;
const HAND_STEP = 32;

export const SYMBOL_SIZE = 16;
export const CELL_CENTER = 24;
/** The positions of the four numbers on a card: top, left, right and bottom. */
const NUMBERS: Point[] = [
  [6.5, 1.5],
  [2.5, 9.75],
  [10.5, 9.75],
  [6.5, 17.75],
];
const MARK: Point = [20, 23];

const SURE = 0.6;
const POSSIBLE = 0.5;
/** When the position of the screen is known, an empty place has 0.4 or less, also in a photo. */
const READABLE = 0.44;
const BACK = 0.5;
const MARKED = 0.45;

type Matrix = number[];
export type Projection = (x: number, y: number) => Point;

/** Solves a system of linear equations (Gauss). */
const solve = (rows: number[][]) => {
  const size = rows.length;
  for (let column = 0; column < size; column++) {
    let pivot = column;
    for (let row = column + 1; row < size; row++)
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column]))
        pivot = row;
    [rows[column], rows[pivot]] = [rows[pivot], rows[column]];
    for (let row = 0; row < size; row++) {
      if (row === column) continue;
      const factor = rows[row][column] / rows[column][column];
      for (let i = column; i <= size; i++)
        rows[row][i] -= factor * rows[column][i];
    }
  }
  return rows.map((row, i) => row[size] / row[i]);
};

/** The projection that puts the four points of the game on the four points of the picture. */
export const projectionOf = (from: Corners, to: Corners): Projection => {
  const [a, b, c, d, e, f, g, h]: Matrix = solve(
    from.flatMap(([x, y], i) => {
      const [u, v] = to[i];
      return [
        [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
        [0, 0, 0, x, y, 1, -v * x, -v * y, v],
      ];
    }),
  );
  return (x, y) => {
    const depth = g * x + h * y + 1;
    return [(a * x + b * y + c) / depth, (d * x + e * y + f) / depth];
  };
};

const cornersOf = (x: number, y: number, w: number, h: number): Corners => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
const SCREEN = cornersOf(0, 0, WIDTH, HEIGHT);
const BOARD_CORNERS = cornersOf(...BOARD, 3 * CARD, 3 * CARD);
const moved = (corners: Corners, projection: Projection) =>
  corners.map(([x, y]) => projection(x, y)) as Corners;
/** The corners of the board in a picture, from the corners of the screen of the game, and the opposite. */
export const boardOf = (screen: Corners) =>
  moved(BOARD_CORNERS, projectionOf(SCREEN, screen));
export const screenOf = (board: Corners) =>
  moved(SCREEN, projectionOf(BOARD_CORNERS, board));

/** The average color of an area of the picture with the size of `reach` pixels of the game. */
const colorAt = (
  { width, height, data }: Picture,
  projection: Projection,
  x: number,
  y: number,
  reach: number,
) => {
  const color = [0, 0, 0];
  for (const dx of [-reach, reach])
    for (const dy of [-reach, reach]) {
      const [u, v] = projection(x + dx, y + dy);
      const column = Math.max(0, Math.min(width - 1, Math.floor(u)));
      const row = Math.max(0, Math.min(height - 1, Math.floor(v)));
      const start = 4 * (row * width + column);
      for (let i = 0; i < 3; i++) color[i] += data[start + i] / 4;
    }
  return color;
};

/** An area of the picture in gray. */
interface Area {
  width: number;
  values: Float32Array;
  /** The pixels of the area for each pixel of the game. */
  scale: number;
}
const areaOf = (
  picture: Picture,
  projection: Projection,
  [left, top]: Point,
  width: number,
  height: number,
  scale: number,
): Area => {
  const columns = Math.ceil(width * scale);
  const rows = Math.ceil(height * scale);
  const values = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      const [red, green, blue] = colorAt(
        picture,
        projection,
        left + (column + 0.5) / scale,
        top + (row + 0.5) / scale,
        0.25,
      );
      values[row * columns + column] = (red + green + blue) / 3;
    }
  return { width: columns, values, scale };
};

const FLAT = 30;
/** The correlation of a shape with an area, from -1 to 1. The light of the picture does not change it. */
const correlation = (
  { width, values, scale }: Area,
  shape: Shape,
  left: number,
  top: number,
) => {
  let count = 0;
  let sumA = 0;
  let sumB = 0;
  let squareA = 0;
  let squareB = 0;
  let product = 0;
  for (let y = 0; y < shape.height; y++) {
    const row = (top + y * scale) * width + left;
    for (let x = 0; x < shape.width; x++) {
      const index = y * shape.width + x;
      if (!shape.mask[index]) continue;
      const a = values[row + x * scale];
      const b = shape.values[index];
      count++;
      sumA += a;
      sumB += b;
      squareA += a * a;
      squareB += b * b;
      product += a * b;
    }
  }
  const varianceA = squareA - (sumA * sumA) / count;
  const varianceB = squareB - (sumB * sumB) / count;
  if (varianceA < FLAT * count) return 0;
  return (product - (sumA * sumB) / count) / Math.sqrt(varianceA * varianceB);
};

interface Read {
  id: number;
  /** The version of the game. */
  font: number;
  score: number;
  shift: Point;
}
/** The numbers of a card, which are different in all the cards. `reach` is how far they can be from their place. */
const readNumbers = (
  picture: Picture,
  projection: Projection,
  [x, y]: Point,
  { fonts }: Symbols,
  reach: number,
  scale: number,
): Read => {
  const margin = reach + 1;
  const area = areaOf(
    picture,
    projection,
    [x - margin, y - margin],
    27 + 2 * margin,
    33 + 2 * margin,
    scale,
  );
  const best: Read = { id: 0, font: 0, score: 0, shift: [0, 0] };
  const steps = reach * scale;
  for (const [index, font] of fonts.entries())
    for (let dy = -steps; dy <= steps; dy++)
      for (let dx = -steps; dx <= steps; dx++) {
        const scores = NUMBERS.map(([left, top]) =>
          font.map((shape) =>
            correlation(
              area,
              shape,
              Math.round((left + margin) * scale) + dx,
              Math.round((top + margin) * scale) + dy,
            ),
          ),
        );
        for (const { id, values } of CARDS) {
          const score =
            (scores[0][values[0] - 1] +
              scores[1][values[1] - 1] +
              scores[2][values[2] - 1] +
              scores[3][values[3] - 1]) /
            4;
          if (score > best.score)
            Object.assign(best, {
              id,
              font: index,
              score,
              shift: [dx / scale, dy / scale],
            });
        }
      }
  return best;
};

const readBack = (
  picture: Picture,
  projection: Projection,
  [x, y]: Point,
  { back }: Symbols,
  reach: number,
): Pick<Read, 'score' | 'shift'> => {
  const area = areaOf(
    picture,
    projection,
    [x - reach, y - reach],
    CARD + 2 * reach,
    HAND_STEP + 2 * reach,
    1,
  );
  let score = 0;
  let shift: Point = [0, 0];
  for (let dy = -reach; dy <= reach; dy++)
    for (let dx = -reach; dx <= reach; dx++) {
      const value = correlation(area, back, dx + reach, dy + reach);
      if (value > score) {
        score = value;
        shift = [dx, dy];
      }
    }
  return { score, shift };
};

const hueOf = ([red, green, blue]: number[]) => {
  const high = Math.max(red, green, blue);
  const range = high - Math.min(red, green, blue);
  if (!range) return { hue: 0, saturation: 0, light: high / 255 };
  const sector =
    high === red
      ? (green - blue) / range + 6
      : high === green
        ? (blue - red) / range + 2
        : (red - green) / range + 4;
  return {
    hue: (sector * 60) % 360,
    saturation: range / high,
    light: high / 255,
  };
};

/** How many points of a card have each hue. */
type Hues = number[];
const HUE_STEP = 15;
const HUE_COUNT = 360 / HUE_STEP;
/** The drawing of a card can cover almost all its background. Then all the points count. */
const FEWEST_POINTS = 24;

const huesOf = (
  picture: Picture,
  projection: Projection,
  [x, y]: Point,
  height: number,
  background: Uint8Array,
): Hues => {
  const hues: Hues = new Array(HUE_COUNT).fill(0);
  const hidden: Hues = new Array(HUE_COUNT).fill(0);
  let points = 0;
  for (let dy = 4; dy < height - 4; dy += 2)
    for (let dx = 4; dx < CARD - 4; dx += 2) {
      const { hue, saturation } = hueOf(
        colorAt(picture, projection, x + dx, y + dy, 0.5),
      );
      if (saturation < 0.12) continue;
      const isBackground = background[dy * CARD + dx];
      const target = isBackground ? hues : hidden;
      target[Math.floor(hue / HUE_STEP) % HUE_COUNT]++;
      if (isBackground) points++;
    }
  return points < FEWEST_POINTS
    ? hues.map((count, hue) => count + hidden[hue])
    : hues;
};

/** The usual part of each hue: blue for the user and pink for the rival, which is violet or orange in some photos. */
const usualHues = (parts: [from: number, to: number, part: number][]): Hues =>
  Array.from({ length: HUE_COUNT }, (_, index) =>
    parts.reduce(
      (sum, [from, to, part]) =>
        index * HUE_STEP >= from && index * HUE_STEP < to
          ? sum + (part * HUE_STEP) / (to - from)
          : sum,
      0.15 / HUE_COUNT,
    ),
  );
const USUAL_HUES: Record<Owner, Hues> = {
  player: usualHues([
    [150, 195, 0.1],
    [195, 240, 0.75],
  ]),
  rival: usualHues([
    [0, 45, 0.2],
    [240, 315, 0.2],
    [315, 360, 0.45],
  ]),
};
/** The usual hues count as this number of points, next to the ones of the hands. */
const USUAL_WEIGHT = 100;

/** The hands show how the picture changes the two backgrounds, because their owner is known. */
const ownerFinder = (hands: Record<Owner, Hues[]>) => {
  const chancesOf = (owner: Owner) => {
    const counts = USUAL_HUES[owner].map((part, hue) =>
      hands[owner].reduce((sum, hues) => sum + hues[hue], part * USUAL_WEIGHT),
    );
    const total = counts.reduce((sum, count) => sum + count, 0);
    return counts.map((count, hue) =>
      Math.log((count / total) * 0.9 + 0.1 * USUAL_HUES[owner][hue]),
    );
  };
  const player = chancesOf('player');
  const rival = chancesOf('rival');
  return (hues: Hues): Owner =>
    hues.reduce(
      (sum, count, hue) => sum + count * (player[hue] - rival[hue]),
      0,
    ) >= 0
      ? 'player'
      : 'rival';
};

const MARK_REACH = 3;
const MARK_SCALE = 2;
const readMark = (
  picture: Picture,
  projection: Projection,
  [x, y]: Point,
  { marks }: Symbols,
) => {
  const [left, top] = MARK;
  const area = areaOf(
    picture,
    projection,
    [x + left - MARK_REACH, y + top - MARK_REACH],
    24 + 2 * MARK_REACH,
    16 + 2 * MARK_REACH,
    MARK_SCALE,
  );
  const steps = 2 * MARK_REACH * MARK_SCALE;
  const [best] = marks
    .map(({ value, shape }) => {
      let score = 0;
      for (let dy = 0; dy <= steps; dy++)
        for (let dx = 0; dx <= steps; dx++)
          score = Math.max(score, correlation(area, shape, dx, dy));
      return { value, score };
    })
    .sort((a, b) => b.score - a.score);
  return best;
};

/** The game mixes the symbol of the element with the board. */
const readElement = (
  picture: Picture,
  projection: Projection,
  [x, y]: Point,
  board: Picture,
  { elements }: Symbols,
) => {
  const start = (CARD - CELL_CENTER) / 2;
  const seen: number[] = [];
  for (let row = 0; row < CELL_CENTER; row++)
    for (let column = 0; column < CELL_CENTER; column++)
      seen.push(
        ...colorAt(
          picture,
          projection,
          x + start + column + 0.5,
          y + start + row + 0.5,
          0.3,
        ),
      );
  const inset = (CELL_CENTER - SYMBOL_SIZE) / 2;
  /** The mean of the correlations of the three colors. */
  const compare = (symbol: Picture | null, dx = 0, dy = 0) => {
    let total = 0;
    for (let channel = 0; channel < 3; channel++) {
      let [n, a, b, aa, bb, ab] = [0, 0, 0, 0, 0, 0];
      for (let row = 2; row < CELL_CENTER - 2; row++)
        for (let column = 2; column < CELL_CENTER - 2; column++) {
          const index = row * CELL_CENTER + column;
          let value = board.data[4 * index + channel];
          const u = column - inset - dx;
          const v = row - inset - dy;
          if (
            symbol &&
            u >= 0 &&
            v >= 0 &&
            u < SYMBOL_SIZE &&
            v < SYMBOL_SIZE
          ) {
            const at = 4 * (v * SYMBOL_SIZE + u);
            if (symbol.data[at + 3])
              value = (value + symbol.data[at + channel]) / 2;
          }
          const other = seen[3 * index + channel];
          n++;
          a += value;
          b += other;
          aa += value * value;
          bb += other * other;
          ab += value * other;
        }
      total +=
        (ab - (a * b) / n) /
        Math.sqrt((aa - (a * a) / n + 1) * (bb - (b * b) / n + 1));
    }
    return total / 3;
  };
  let best = { element: undefined as Element | undefined, score: 0 };
  for (const { element, frames } of elements)
    for (const frame of frames)
      for (const dy of [-1, 0, 1])
        for (const dx of [-1, 0, 1]) {
          const score = compare(frame, dx, dy);
          if (score > best.score) best = { element, score };
        }
  return { ...best, plain: compare(null) };
};

/** The length of the edge of a shape for its size: 3.5 for a circle, and more for a shape with points. */
const edgeOf = (points: Set<number>, width: number) => {
  let edge = 0;
  for (const point of points)
    for (const next of [point - 1, point + 1, point - width, point + width])
      if (!points.has(next)) edge++;
  return edge / Math.sqrt(points.size);
};

const COLOR_SCALE = 2;
const FEWEST_VIOLET = 20;
const FEWEST_BLUE = 120;
const FEWEST_TEAL = 90;
const CRYSTAL_EDGE = 6.5;
/**
 * The Remastered version has other drawings of the elements, which `elements` does not have. The table
 * never has these colors, but the box with the name of a card does, below the symbols.
 */
const elementByColor = (
  picture: Picture,
  projection: Projection,
  [x, y]: Point,
): Element | undefined => {
  const start = (CARD - CELL_CENTER) / 2;
  const width = CELL_CENTER * COLOR_SCALE;
  const blue = new Set<number>();
  let violet = 0;
  let teal = 0;
  for (let row = 3 * COLOR_SCALE; row < 18 * COLOR_SCALE; row++)
    for (let column = 2 * COLOR_SCALE; column < width - 4; column++) {
      const { hue, saturation, light } = hueOf(
        colorAt(
          picture,
          projection,
          x + start + (column + 0.5) / COLOR_SCALE,
          y + start + (row + 0.5) / COLOR_SCALE,
          0.25,
        ),
      );
      if (light < 0.12 || saturation < 0.4) continue;
      if (hue > 245 && hue < 295 && saturation > 0.65) violet++;
      else if (hue > 205 && hue <= 245) blue.add(row * width + column);
      else if (hue > 165 && hue <= 205) teal++;
    }
  if (blue.size > FEWEST_BLUE && blue.size > teal)
    return edgeOf(blue, width) > CRYSTAL_EDGE ? Element.ice : Element.water;
  if (violet > FEWEST_VIOLET) return Element.poison;
  return teal > FEWEST_TEAL ? Element.wind : undefined;
};

/** A yellow arrow is above the hand of the player whose turn it is. In some photos it is green, and the table is yellow. */
const turnOf = (picture: Picture, projection: Projection) => {
  const count = (left: number) => {
    const points = [];
    for (let y = 4; y < 34; y++)
      for (let x = left; x < left + 36; x++)
        points.push(hueOf(colorAt(picture, projection, x, y, 0.25)));
    // The arrow covers less than half of the area, so the middle value is the light of the table.
    const lights = points.map(({ light }) => light).sort((a, b) => a - b);
    const table = lights[Math.floor(lights.length / 2)];
    const least = Math.max(0.35, 1.3 * table);
    return points.filter(
      ({ hue, saturation, light }) =>
        hue > 48 && hue < 110 && saturation > 0.65 && light > least,
    ).length;
  };
  const rival = count(34);
  const player = count(314);
  if (Math.max(rival, player) < 20) return undefined;
  if (Math.min(rival, player) * 3 > Math.max(rival, player)) return undefined;
  return rival > player ? 'rival' : 'player';
};

const CELLS = Array.from(
  { length: 9 },
  (_, cell): Point => [
    BOARD[0] + CARD * (cell % 3),
    BOARD[1] + CARD * Math.floor(cell / 3),
  ],
);
const handPlaces = (owner: Owner, index: number) =>
  HAND_COLUMNS[owner].map((x): Point => [x, LAST_IN_HAND - HAND_STEP * index]);
const HAND_PLACES = (['player', 'rival'] as const).flatMap((owner) =>
  Array.from({ length: HAND_SIZE }, (_, index) =>
    handPlaces(owner, index),
  ).flat(),
);

interface Sight {
  at: Point;
  shift: Point;
  score: number;
  font?: number;
}
const WIDE_REACH = 8;
/** The things that the picture shows near their place. */
export type ReadingStage = 'searching' | 'aligning' | 'hands' | 'board';
export interface ReadingProgress {
  stage: ReadingStage;
  /** The part of the work that is complete, from 0 to 1. */
  done: number;
}
type OnProgress = (progress: ReadingProgress) => void;
/** Gets a part of one step, from 0 to 1. */
type OnStep = (done: number) => void;
/** The reading of the cards starts at this part of the work. */
const READING_START = 0.8;
const BOARD_START = 0.9;

const sightsOf = (
  picture: Picture,
  corners: Corners,
  symbols: Symbols,
  reach: number,
  onStep: OnStep,
): Sight[] => {
  const projection = projectionOf(SCREEN, corners);
  const scale = reach > 3 ? 1 : 2;
  const places = [...CELLS, ...HAND_PLACES];
  const cards = places.map((at, index) => {
    onStep(index / places.length);
    return {
      at,
      ...readNumbers(picture, projection, at, symbols, reach, scale),
    };
  });
  const backs = HAND_PLACES.map((at) => ({
    at,
    ...readBack(picture, projection, at, symbols, reach),
  }));
  return [...cards, ...backs].filter(({ score }) => score > POSSIBLE);
};

const STIFFNESS = 0.05;
/** Moves the corners to the places of the things that the picture shows. */
const corrected = (corners: Corners, sights: Sight[]): Corners => {
  const projection = projectionOf(SCREEN, corners);
  const move = (axis: 0 | 1) => {
    // Each corner has a movement, and the one of a point is the mean of them by its distance.
    const rows = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]);
    const add = (weights: number[], value: number, strength: number) => {
      for (const [i, a] of weights.entries()) {
        for (const [j, b] of weights.entries()) rows[i][j] += strength * a * b;
        rows[i][4] += strength * a * value;
      }
    };
    for (const { at, shift, score } of sights) {
      const u = (at[0] + 10) / WIDTH;
      const v = (at[1] + 14) / HEIGHT;
      add(
        [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v],
        shift[axis],
        score ** 4,
      );
    }
    // Without sufficient cards, the corners move together.
    for (let i = 0; i < 4; i++) {
      const weights = [0, 0, 0, 0];
      weights[i] = 1;
      weights[(i + 1) % 4] = -1;
      add(weights, 0, STIFFNESS);
    }
    add([1, -1, 1, -1], 0, STIFFNESS);
    for (let i = 0; i < 4; i++) rows[i][i] += 1e-6;
    return solve(rows);
  };
  const [horizontal, vertical] = [move(0), move(1)];
  return SCREEN.map(([x, y], i) =>
    projection(x + horizontal[i], y + vertical[i]),
  ) as Corners;
};

/** The best cards for a position count more than many bad ones. */
const worthOf = (sights: Sight[]) =>
  sights.reduce((sum, { score }) => sum + (score - POSSIBLE), 0);

const PASSES = [WIDE_REACH, WIDE_REACH, 4, 3, 2];
const aligned = (
  picture: Picture,
  first: Corners,
  all: Symbols,
  onProgress: OnProgress,
) => {
  let corners = first;
  let symbols = all;
  const reportOf = (pass: number) => (done: number) =>
    onProgress({
      stage: PASSES[pass] === WIDE_REACH ? 'searching' : 'aligning',
      done: (READING_START * (pass + done)) / (PASSES.length + 1),
    });
  for (const [pass, reach] of PASSES.entries()) {
    const sights = sightsOf(picture, corners, symbols, reach, reportOf(pass));
    if (!sights.length) return { corners, value: 0 };
    corners = corrected(corners, sights);
    // A picture has only one version of the numbers, so the next searches are quicker.
    if (symbols === all) {
      const worth = all.fonts.map((_, font) =>
        worthOf(sights.filter((sight) => sight.font === font)),
      );
      const best = worth.indexOf(Math.max(...worth));
      symbols = { ...all, fonts: [all.fonts[best]] };
    }
  }
  const last = sightsOf(picture, corners, symbols, 1, reportOf(PASSES.length));
  return { corners, value: worthOf(last) };
};

const FINDER_SIZE = 400;
/** The largest area of the picture with the pixels that `isIn` accepts, as four corners. */
const areaCorners = (
  { width, height, data }: Picture,
  isIn: (color: number[]) => boolean,
): Corners | null => {
  const step = Math.max(1, Math.max(width, height) / FINDER_SIZE);
  const columns = Math.floor(width / step);
  const rows = Math.floor(height / step);
  const state = new Uint8Array(columns * rows);
  for (let i = 0; i < state.length; i++) {
    const x = Math.floor((i % columns) * step + step / 2);
    const y = Math.floor(Math.floor(i / columns) * step + step / 2);
    const start = 4 * (y * width + x);
    if (isIn([data[start], data[start + 1], data[start + 2]])) state[i] = 1;
  }
  let largest: number[] = [];
  for (let i = 0; i < state.length; i++) {
    if (state[i] !== 1) continue;
    const area = [i];
    state[i] = 2;
    for (const index of area) {
      const x = index % columns;
      for (const next of [
        ...(x ? [index - 1] : []),
        ...(x < columns - 1 ? [index + 1] : []),
        index - columns,
        index + columns,
      ])
        if (state[next] === 1) {
          state[next] = 2;
          area.push(next);
        }
    }
    if (area.length > largest.length) largest = area;
  }
  if (largest.length < state.length / 20) return null;
  const extreme = (right: number, down: number): Point => {
    let best = -Infinity;
    let point: Point = [0, 0];
    for (const index of largest) {
      const x = index % columns;
      const y = Math.floor(index / columns);
      const value = right * x + down * y;
      if (value <= best) continue;
      best = value;
      point = [
        (x + (right > 0 ? 1 : 0)) * step,
        (y + (down > 0 ? 1 : 0)) * step,
      ];
    }
    return point;
  };
  return [extreme(-1, -1), extreme(1, -1), extreme(1, 1), extreme(-1, 1)];
};

const isLight = (color: number[]) => Math.max(...color) > 24;
/**
 * The table is brown, and a part of it can be red in a photo. Its cards do not touch the edge of the
 * screen, so the corners do not need them.
 */
const isTable = (least: number) => (color: number[]) => {
  const { hue, light, saturation } = hueOf(color);
  return light > 0.12 && saturation > least && (hue < 60 || hue > 345);
};

const LARGEST_SKEW = 0.03;
/** A dark corner of the table is not in its area. Each result has one corner calculated from the other three. */
const repairedCorners = (corners: Corners): Corners[] => {
  const [a, b, c, d] = corners;
  const skew = [0, 1].map((axis) => a[axis] - b[axis] + c[axis] - d[axis]);
  const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (Math.hypot(...skew) < LARGEST_SKEW * width) return [];
  return corners.map(
    (_, repaired) =>
      corners.map(([x, y], index) => {
        if (index !== repaired) return [x, y];
        const sign = index % 2 ? 1 : -1;
        return [x + sign * skew[0], y + sign * skew[1]];
      }) as Corners,
  );
};

const candidatesOf = (picture: Picture): Corners[] => {
  const { width, height } = picture;
  const screen = Math.min(width, (height * 4) / 3);
  const tables = [0.45, 0.25].flatMap((least): Corners[] => {
    const corners = areaCorners(picture, isTable(least));
    return corners ? [corners] : [];
  });
  return [
    areaCorners(picture, isLight),
    ...tables,
    cornersOf((width - screen) / 2, 0, screen, height),
    cornersOf(0, 0, width, height),
    ...tables.flatMap(repairedCorners),
  ].filter((corners) => corners !== null);
};

const ENOUGH = 1;
/** The corners of the screen of the game. Null: the picture does not show a match, or it is not clear. */
export const findScreen = (
  picture: Picture,
  symbols: Symbols,
  onProgress: OnProgress = () => {},
) => {
  let best: { corners: Corners; value: number } | null = null;
  for (const [index, corners] of candidatesOf(picture).entries()) {
    // The first areas are usually correct, so each one gets half of the work that is left.
    const found = aligned(picture, corners, symbols, ({ stage, done }) =>
      onProgress({
        stage,
        done: READING_START - 0.5 ** index * (READING_START - done / 2),
      }),
    );
    if (found.value > (best?.value ?? 0)) best = found;
    if (found.value > ENOUGH) break;
  }
  return best && best.value > SURE - POSSIBLE ? best.corners : null;
};

export const alignScreen = (
  picture: Picture,
  corners: Corners,
  symbols: Symbols,
  onProgress: OnProgress = () => {},
) => aligned(picture, corners, symbols, onProgress).corners;

const ELEMENT_SCORE = 0.6;
const ELEMENT_GAIN = 0.12;

/** Reads the match when the position of the screen is known. */
export const readMatch = (
  picture: Picture,
  corners: Corners,
  symbols: Symbols,
  onProgress: OnProgress = () => {},
): FoundMatch => {
  const projection = projectionOf(SCREEN, corners);
  const cardAt = (at: Point) => {
    const { id, score } = readNumbers(picture, projection, at, symbols, 2, 2);
    return score < READABLE ? undefined : { id, score, at };
  };
  const hues: Record<Owner, Hues[]> = { player: [], rival: [] };
  const handOf = (owner: Owner) => {
    const hand: (FoundCard | null)[] = [];
    for (let index = 0; index < HAND_SIZE; index++) {
      const places = handPlaces(owner, index);
      const [card] = places
        .flatMap((at) => cardAt(at) ?? [])
        .sort((a, b) => b.score - a.score);
      if (card) {
        hand.push({ id: card.id, score: card.score, owner });
        hues[owner].push(
          huesOf(
            picture,
            projection,
            card.at,
            HAND_STEP,
            symbols.backgrounds[card.id],
          ),
        );
        continue;
      }
      const isBack = places.some(
        (at) => readBack(picture, projection, at, symbols, 2).score > BACK,
      );
      if (!isBack) break;
      hand.push(null);
    }
    return hand;
  };
  onProgress({ stage: 'hands', done: READING_START });
  const hands = { player: handOf('player'), rival: handOf('rival') };

  const ownerOf = ownerFinder(hues);
  const cells = CELLS.map((at, index): FoundCell => {
    onProgress({
      stage: 'board',
      done: BOARD_START + ((1 - BOARD_START) * index) / CELLS.length,
    });
    const found = cardAt(at);
    if (found) {
      const { id, score } = found;
      const owner = ownerOf(
        huesOf(picture, projection, at, CARD, symbols.backgrounds[id]),
      );
      const card = { id, score, owner };
      const mark = readMark(picture, projection, at, symbols);
      return mark.score > MARKED ? { card, mark: mark.value } : { card };
    }
    const { element, plain, score } = readElement(
      picture,
      projection,
      at,
      symbols.cells[index],
      symbols,
    );
    if (score > ELEMENT_SCORE && score - plain > ELEMENT_GAIN)
      return { element };
    return { element: elementByColor(picture, projection, at) };
  });
  return {
    corners,
    cells,
    hands,
    turn: turnOf(picture, projection),
  };
};
