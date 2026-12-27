// Decode the images of the game and write them as PNG files.
import { crc32, deflateSync } from 'node:zlib';
import { type Disc, findTable } from './disc.mts';
import { CARD_COUNT } from './tables.mts';

const MENU_FILE = 21;
/** The first bytes of the image with the characters, in rows and in this order. */
const PORTRAITS_START = '10000000090000000c0200000002d8000001010000000200';
const PORTRAITS =
  'squall zell irvine quistis rinoa selphie seifer edea laguna kiros ward'.split(
    ' ',
  );
const PORTRAIT_WIDTH = 32;
const PORTRAIT_HEIGHT = 48;

/** Return the four bytes of a 16-bit color. The color 0 is transparent. */
export const rgbaOf = (color: number) => {
  const channel = (index: number) => {
    const value = (color >> (5 * index)) & 31;
    return (value << 3) | (value >> 2);
  };
  return [channel(0), channel(1), channel(2), color ? 255 : 0];
};

/** Return the RGBA pixels of an image that has a palette of 16-bit colors. */
export function indexedPixels(palette: Buffer, indexes: Buffer): Buffer {
  const out = Buffer.alloc(indexes.length * 4);
  for (const [i, index] of indexes.entries()) {
    out.set(rgbaOf(palette.readUInt16LE((2 * index) % palette.length)), 4 * i);
  }
  return out;
}

function pngChunk(type: string, content: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), content]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(content.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, checksum]);
}

/** Make a PNG file from RGBA pixels. */
export function pngImage(width: number, pixels: Buffer): Buffer {
  const row = width * 4;
  const height = pixels.length / row;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6], 8);
  const lines = Array.from({ length: height }, (_, y) =>
    Buffer.concat([Buffer.alloc(1), pixels.subarray(y * row, (y + 1) * row)]),
  );
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(Buffer.concat(lines), { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const CARD_PICTURES_START = '10000000090000000c7000000003c800';
const CARD_PICTURES_WIDTH = 1792;
/** Two cards, one next to the other, have one palette of 256 colors. Each card uses one half. */
const CARD_COLORS = 128;
export const CARD_SIZE = 64;
export const CARD_COLUMNS = 11;
const CARDS_IN_COLUMN = 8;

/**
 * Return one image with the pictures of all the cards, in rows. The background is transparent: the
 * game draws a gradient behind each picture, from #c0e0ff to #304080 for the cards of the player and
 * from #ffc0e0 to #803040 for the cards of the opponent.
 */
export function cardPictures(
  cardGame: Buffer,
  count: number,
  first = 0,
): Buffer {
  const data = cardGame.subarray(findTable(cardGame, CARD_PICTURES_START));
  const indexes = data.subarray(8 + data.readUInt32LE(8) + 12);
  const palette = (card: number) => data.subarray(20 + 2 * CARD_COLORS * card);
  const width = Math.min(count, CARD_COLUMNS) * CARD_SIZE;
  const out = Buffer.alloc(
    width * Math.ceil(count / CARD_COLUMNS) * CARD_SIZE * 4,
  );
  for (let position = 0; position < count; position++) {
    const card = first + position;
    const column = 2 * Math.floor(card / CARDS_IN_COLUMN) + (card % 2);
    const row = (card % CARDS_IN_COLUMN) >> 1;
    const left = (position % CARD_COLUMNS) * CARD_SIZE;
    const top = Math.floor(position / CARD_COLUMNS) * CARD_SIZE;
    for (let y = 0; y < CARD_SIZE; y++) {
      const start =
        (row * CARD_SIZE + y) * CARD_PICTURES_WIDTH + column * CARD_SIZE;
      const line = indexes.subarray(start, start + CARD_SIZE);
      for (const [x, index] of line.entries()) {
        const color = palette(card).readUInt16LE(2 * index);
        out.set(rgbaOf(color), ((top + y) * width + left + x) * 4);
      }
    }
  }
  return pngImage(width, out);
}

/** The picture after the last card is the back of all the cards. */
export const cardBack = (cardGame: Buffer) =>
  cardPictures(cardGame, 1, CARD_COUNT);

/** Return the portrait of each character, by file name. */
export function portraits(disc: Disc): Record<string, Buffer> {
  const menu = disc.rootFile(MENU_FILE);
  const data = menu.subarray(findTable(menu, PORTRAITS_START));
  const image = 8 + data.readUInt32LE(8);
  const width = data.readUInt16LE(image + 8) * 2;
  const indexes = data.subarray(image + 12);
  const palette = data.subarray(20, image);
  return Object.fromEntries(
    PORTRAITS.map((name, i) => {
      const lines = Array.from({ length: PORTRAIT_HEIGHT }, (_, y) => {
        const left = (i * PORTRAIT_WIDTH) % width;
        const top = PORTRAIT_HEIGHT * Math.floor((i * PORTRAIT_WIDTH) / width);
        const start = (top + y) * width + left;
        return indexes.subarray(start, start + PORTRAIT_WIDTH);
      });
      const pixels = indexedPixels(palette, Buffer.concat(lines));
      return [`portraits/${name}.png`, pngImage(PORTRAIT_WIDTH, pixels)];
    }),
  );
}
