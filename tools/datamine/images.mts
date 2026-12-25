// Decode the images of the game and write them as PNG files.
import { crc32, deflateSync } from 'node:zlib';
import type { Disc } from './disc.mts';

const MENU_FILE = 21;
/** The first image of the menu file. It has the characters in rows, in this order. */
const PORTRAITS_OFFSET = 0x13800;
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

/** Return the portrait of each character, by file name. */
export function portraits(disc: Disc): Record<string, Buffer> {
  const data = disc.rootFile(MENU_FILE).subarray(PORTRAITS_OFFSET);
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
