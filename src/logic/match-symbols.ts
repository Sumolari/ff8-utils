import shapes from '@/data/card-shapes.json';
import { Element } from '@/models/element';
import {
  CELL_CENTER,
  type Picture,
  type Shape,
  SYMBOL_SIZE,
  type Symbols,
} from './match-picture';

/** The order of the symbols in the image. */
const ELEMENTS = [
  Element.fire,
  Element.ice,
  Element.thunder,
  Element.earth,
  Element.poison,
  Element.wind,
  Element.water,
  Element.holy,
];
const ELEMENTS_IN_ROW = 4;
const FRAMES = 4;
const CELLS = 9;
/** The width of the picture of the back of a card, and the part of it that the next card of a hand does not cover. */
export const BACK_SIZE = 64;
const VISIBLE_BACK = 32;

const cropped = (
  { width, data }: Picture,
  left: number,
  top: number,
  size: number,
): Picture => {
  const result = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    const start = 4 * ((top + y) * width + left);
    result.set(data.subarray(start, start + 4 * size), 4 * y * size);
  }
  return { width: size, height: size, data: result };
};

/** Each character is the light of a pixel, from 0 to f. A point is not a part of the shape. */
const parsed = (rows: string[]): Shape => {
  const characters = [...rows.join('')];
  return {
    width: rows[0].length,
    height: rows.length,
    values: Float32Array.from(characters, (value) =>
      value === '.' ? 0 : 17 * Number.parseInt(value, 16),
    ),
    mask: Uint8Array.from(characters, (value) => (value === '.' ? 0 : 1)),
  };
};

const backShape = ({ width, data }: Picture): Shape => ({
  width,
  height: VISIBLE_BACK,
  values: Float32Array.from(
    { length: width * VISIBLE_BACK },
    (_, i) => (data[4 * i] + data[4 * i + 1] + data[4 * i + 2]) / 3,
  ),
  mask: new Uint8Array(width * VISIBLE_BACK).fill(1),
});

const CARDS_IN_ROW = 11;
const CARD_COUNT = 110;
/** The image of the cards has no color where the background of the owner is visible. */
const FAINTEST = 32;
const backgroundsOf = ({ width, data }: Picture) =>
  Array.from({ length: CARD_COUNT }, (_, id) => {
    const left = BACK_SIZE * (id % CARDS_IN_ROW);
    const top = BACK_SIZE * Math.floor(id / CARDS_IN_ROW);
    return Uint8Array.from({ length: BACK_SIZE ** 2 }, (_, i) => {
      const x = left + (i % BACK_SIZE);
      const y = top + Math.floor(i / BACK_SIZE);
      return data[4 * (y * width + x) + 3] < FAINTEST ? 1 : 0;
    });
  });

export interface SymbolPictures {
  symbols: Picture;
  back: Picture;
  cards: Picture;
}
export const symbolsFrom = ({
  symbols: image,
  back,
  cards,
}: SymbolPictures): Symbols => ({
  backgrounds: backgroundsOf(cards),
  fonts: Object.values(shapes).map(({ numbers }) => numbers.map(parsed)),
  back: backShape(back),
  marks: Object.values(shapes).flatMap(({ marks: [more, less] }) => [
    { value: 1 as const, shape: parsed(more) },
    { value: -1 as const, shape: parsed(less) },
  ]),
  elements: ELEMENTS.map((element, index) => ({
    element,
    frames: Array.from({ length: FRAMES }, (_, frame) =>
      cropped(
        image,
        SYMBOL_SIZE * (FRAMES * (index % ELEMENTS_IN_ROW) + frame),
        SYMBOL_SIZE * Math.floor(index / ELEMENTS_IN_ROW),
        SYMBOL_SIZE,
      ),
    ),
  })),
  cells: Array.from({ length: CELLS }, (_, cell) =>
    cropped(
      image,
      CELL_CENTER * cell,
      SYMBOL_SIZE * (ELEMENTS.length / ELEMENTS_IN_ROW),
      CELL_CENTER,
    ),
  ),
});
