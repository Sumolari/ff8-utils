// The symbols of the card game, with which the site reads a picture of a match.
import { findTable } from './disc.mts';
import { CARD_SIZE, pngImage, rgbaOf } from './images.mts';

/** The first bytes of the image with the symbols and of the one with the board. */
const SYMBOLS_START = '10000000080000000c0c00000000e000300020000000638c';
const BOARD_START =
  '10000000020000000ca00200400300008001e000cb00ec00cb00aa00890468048904aa00';
const SYMBOLS_WIDTH = 768;
const COLORS = 16;
const GRAY_PALETTE = 27;
const FIRST_ELEMENT_PALETTE = 3;
const PALETTES_OF_ELEMENT = 3;
const ELEMENT_COUNT = 8;
const FRAME_COUNT = 4;
const ELEMENTS_IN_ROW = 4;
const ELEMENT_SIZE = 16;
const FIRST_ELEMENT_ROW = 16;

const BOARD_WIDTH = 384;
const BOARD_LEFT = 96;
const BOARD_TOP = 16;
const CELLS_IN_ROW = 3;
/** Only the middle of a cell, where the game shows its element. */
const CENTER = 24;

const IMAGE_WIDTH = ELEMENT_SIZE * FRAME_COUNT * ELEMENTS_IN_ROW;
const CELLS_TOP = (ELEMENT_COUNT / ELEMENTS_IN_ROW) * ELEMENT_SIZE;
export const SYMBOLS_IMAGE = [IMAGE_WIDTH, CELLS_TOP + CENTER];

function symbolsOf(cardGame: Buffer) {
  const data = cardGame.subarray(findTable(cardGame, SYMBOLS_START));
  const indexes = data.subarray(8 + data.readUInt32LE(8) + 12);
  const indexAt = (x: number, y: number) => {
    const position = y * SYMBOLS_WIDTH + x;
    return (indexes[position >> 1] >> (4 * (position & 1))) & 15;
  };
  const colorOf = (palette: number, index: number) =>
    rgbaOf(data.readUInt16LE(20 + 2 * (COLORS * palette + index)));
  return { indexAt, colorOf };
}

/** Return one image with the four pictures of each element and, below them, the middle of the nine cells. */
export function cardSymbols(cardGame: Buffer): Buffer {
  const { indexAt, colorOf } = symbolsOf(cardGame);
  const [width, height] = SYMBOLS_IMAGE;
  const out = Buffer.alloc(width * height * 4);
  for (let y = 0; y < CELLS_TOP; y++)
    for (let x = 0; x < width; x++) {
      const element =
        ELEMENTS_IN_ROW * Math.floor(y / ELEMENT_SIZE) +
        Math.floor(x / (ELEMENT_SIZE * FRAME_COUNT));
      const palette = FIRST_ELEMENT_PALETTE + PALETTES_OF_ELEMENT * element;
      const index = indexAt(x, FIRST_ELEMENT_ROW + y);
      if (index) out.set(colorOf(palette, index), 4 * (y * width + x));
    }

  const board = cardGame.subarray(findTable(cardGame, BOARD_START) + 20);
  const inset = (CARD_SIZE - CENTER) / 2;
  for (let cell = 0; cell < CELLS_IN_ROW ** 2; cell++) {
    const left = BOARD_LEFT + CARD_SIZE * (cell % CELLS_IN_ROW) + inset;
    const top = BOARD_TOP + CARD_SIZE * Math.floor(cell / CELLS_IN_ROW) + inset;
    for (let y = 0; y < CENTER; y++)
      for (let x = 0; x < CENTER; x++) {
        const color = board.readUInt16LE(
          2 * ((top + y) * BOARD_WIDTH + left + x),
        );
        const [red, green, blue] = rgbaOf(color);
        const target = (CELLS_TOP + y) * width + CENTER * cell + x;
        out.set([red, green, blue, 255], 4 * target);
      }
  }
  return pngImage(width, out);
}

/** A shape in rows: one hexadecimal digit for the light of each pixel, or a point out of the shape. */
function shapeOf(
  { indexAt, colorOf }: ReturnType<typeof symbolsOf>,
  [left, top, width, height]: number[],
) {
  const digitAt = (x: number, y: number) => {
    const index = indexAt(left + x, top + y);
    if (!index) return '.';
    const [red, green, blue] = colorOf(GRAY_PALETTE, index);
    return Math.round((red + green + blue) / 3 / 17).toString(16);
  };
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => digitAt(x, y)).join(''),
  );
}

/** Return the numbers of the cards (1 to 10) and the marks +1 and -1. */
export function cardShapes(cardGame: Buffer) {
  const symbols = symbolsOf(cardGame);
  return {
    numbers: Array.from({ length: 10 }, (_, index) =>
      shapeOf(symbols, [16 * (index + 1), 0, 11, 10]),
    ),
    marks: [0, 24].map((left) => shapeOf(symbols, [left, 72, 24, 16])),
  };
}
