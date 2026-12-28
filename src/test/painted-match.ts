import shapes from '@/data/card-shapes.json';
import type { Owner } from '@/logic/arena';
import { cardOf } from '@/logic/cards';
import {
  type Corners,
  type Picture,
  type Point,
  projectionOf,
} from '@/logic/match-picture';

const [WIDTH, HEIGHT, CARD] = [384, 224, 64];
const TABLE = [168, 122, 62];
const GRADIENTS: Record<Owner, [number[], number[]]> = {
  player: [
    [192, 224, 255],
    [48, 64, 128],
  ],
  rival: [
    [255, 192, 224],
    [128, 48, 64],
  ],
};
/** Top, left, right and bottom. */
const NUMBERS: Point[] = [
  [7, 2],
  [3, 10],
  [11, 10],
  [7, 18],
];
const MARK: Point = [20, 23];

interface PaintedCard {
  id: number;
  owner: Owner;
  at: Point;
  mark?: 1 | -1;
}
export type Version = keyof typeof shapes;

/** The screen of the game with only the numbers and the backgrounds of the cards, without their pictures. */
export const paintedScreen = (
  cards: PaintedCard[],
  version: Version = 'original',
): Picture => {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  const paint = (x: number, y: number, color: number[]) =>
    data.set([...color, 255], 4 * (y * WIDTH + x));
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) paint(x, y, TABLE);
  const stamp = (rows: string[], [left, top]: Point) => {
    for (const [y, row] of rows.entries())
      for (const [x, value] of [...row].entries())
        if (value !== '.') {
          const light = 17 * Number.parseInt(value, 16);
          paint(left + x, top + y, [light, light, light]);
        }
  };
  for (const { id, owner, at, mark } of cards) {
    const [from, to] = GRADIENTS[owner];
    for (let y = 1; y < CARD - 1; y++)
      for (let x = 1; x < CARD - 1; x++)
        paint(
          at[0] + x,
          at[1] + y,
          from.map((value, i) => value + ((to[i] - value) * y) / CARD),
        );
    const { numbers, marks } = shapes[version];
    for (const [side, value] of cardOf(id).values.entries())
      stamp(numbers[value - 1], [
        at[0] + NUMBERS[side][0],
        at[1] + NUMBERS[side][1],
      ]);
    if (mark)
      stamp(marks[mark > 0 ? 0 : 1], [at[0] + MARK[0], at[1] + MARK[1]]);
  }
  return { width: WIDTH, height: HEIGHT, data };
};

/** The same screen in a larger picture, as in a photo. */
export const photographed = (
  screen: Picture,
  corners: Corners,
  width: number,
  height: number,
): Picture => {
  const toScreen = projectionOf(corners, [
    [0, 0],
    [WIDTH, 0],
    [WIDTH, HEIGHT],
    [0, HEIGHT],
  ]);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [u, v] = toScreen(x + 0.5, y + 0.5).map(Math.floor);
      const isIn = u >= 0 && v >= 0 && u < WIDTH && v < HEIGHT;
      const start = 4 * (v * WIDTH + u);
      data.set(
        isIn ? screen.data.subarray(start, start + 4) : [30, 30, 34, 255],
        4 * (y * width + x),
      );
    }
  return { width, height, data };
};

export const cellAt = (cell: number): Point => [
  96 + CARD * (cell % 3),
  16 + CARD * Math.floor(cell / 3),
];
/** `index` counts from the bottom card of the hand. */
export const handAt = (owner: Owner, index: number): Point => [
  owner === 'player' ? 300 : 20,
  144 - 32 * index,
];
