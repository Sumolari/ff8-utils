// Read the 3D models of the Guardian Forces from the files of their magic.
// The formats: "Battle/SummonCreatureModels.md" and "Battle/FileFormat_magfiles.md" of
// https://github.com/HobbitDur/FF8ModdingWiki
import { type Disc, unlzs } from './disc.mts';
import { indexedPixels } from './images.mts';
import {
  type Model,
  PALETTE_COLORS,
  type PlacedTriangle,
  range,
  readBones,
  readFrames,
  readGeometry,
  TEXTURE_SIZE,
  type Triangle,
} from './models.mts';
import { battleFiles, ROOT_FILE } from './tables.mts';

const MEMORY_WIDTH = 1024;
const MEMORY_HEIGHT = 512;
const IMAGE_MARK = 0x10;
const IMAGE_KINDS = [8, 9];
const PACK_TABLE = 0x30;
const RECTANGLE_SIZE = 8;
/** The file with the code of a magic is this number after the number of the magic. */
const FIRST_CODE_FILE = 767;

interface Rectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The video memory of the console, with 16 bits for each position. */
class VideoMemory {
  readonly #data = Buffer.alloc(2 * MEMORY_WIDTH * MEMORY_HEIGHT);

  write({ x, y, width, height }: Rectangle, content: Buffer) {
    for (let row = 0; row < height; row++)
      content.copy(
        this.#data,
        2 * ((y + row) * MEMORY_WIDTH + x),
        2 * width * row,
        2 * width * (row + 1),
      );
  }

  /** Return a square of a texture, whose pixels are one byte each. */
  texture(page: number, palette: number, column: number, row: number): Buffer {
    const left = 2 * 64 * (page & 15) + column * TEXTURE_SIZE;
    const top = 256 * ((page >> 4) & 1) + row * TEXTURE_SIZE;
    const lines = range(TEXTURE_SIZE, (y) => {
      const start = 2 * MEMORY_WIDTH * (top + y) + left;
      return this.#data.subarray(start, start + TEXTURE_SIZE);
    });
    const colors = 2 * ((palette >> 6) * MEMORY_WIDTH + 16 * (palette & 63));
    return indexedPixels(
      this.#data.subarray(colors, colors + 2 * PALETTE_COLORS),
      Buffer.concat(lines),
    );
  }
}

const rectangleAt = (data: Buffer, offset: number): Rectangle => ({
  x: data.readUInt16LE(offset),
  y: data.readUInt16LE(offset + 2),
  width: data.readUInt16LE(offset + 4),
  height: data.readUInt16LE(offset + 6),
});

/** Write all the images of a file (the format TIM) to the video memory. */
function writeImages(memory: VideoMemory, file: Buffer) {
  for (let at = 0; at + 20 < file.length; at += 4) {
    if (
      file.readUInt32LE(at) !== IMAGE_MARK ||
      !IMAGE_KINDS.includes(file.readUInt32LE(at + 4))
    )
      continue;
    const blocks: [Rectangle, Buffer][] = [];
    let block = at + 8;
    while (blocks.length < 2 && block + 12 <= file.length) {
      const size = file.readUInt32LE(block);
      const place = rectangleAt(file, block + 4);
      if (size !== 12 + 2 * place.width * place.height) break;
      blocks.push([place, file.subarray(block + 12, block + size)]);
      block += size;
    }
    if (blocks.length < 2) continue;
    for (const [place, content] of blocks) memory.write(place, content);
    at = block - 4;
  }
}

/** The tables of a pack have the position of each texture and palette, or 0 if a different pack has it. */
function writePack(memory: VideoMemory, pack: Buffer, places: Rectangle[]) {
  const [palettes, end] = [pack.readUInt32LE(8), pack.readUInt32LE(24)];
  for (const [index, place] of places.entries()) {
    const entry = PACK_TABLE + 4 * index;
    if (entry >= end) break;
    const offset = pack.readUInt32LE(entry) & 0xffffff;
    const table = entry < palettes ? PACK_TABLE : palettes;
    const content = pack.subarray(table + offset);
    // Some entries of a pack are not images.
    if (offset && 2 * place.width * place.height <= content.length)
      memory.write(place, content);
  }
}

/** Give each square of the video memory that the model uses a number, and read it. */
function withTextures(
  triangles: PlacedTriangle[],
  memory: VideoMemory,
): Pick<Model, 'triangles' | 'textures'> {
  const numbers = new Map<string, number>();
  const textures: Buffer[] = [];
  return {
    triangles: triangles.map((triangle) => {
      const { page, palette, ...own } = triangle;
      const { corners } = own;
      const [column, row] = (['u', 'v'] as const).map((axis) =>
        Math.floor(Math.min(...corners.map((c) => c[axis])) / TEXTURE_SIZE),
      );
      const key = [page & 31, palette, column, row].join();
      const texture = numbers.get(key) ?? textures.length;
      if (texture === textures.length) {
        numbers.set(key, texture);
        textures.push(memory.texture(page, palette, column, row));
      }
      const inside = (value: number, square: number) =>
        Math.min(value - square * TEXTURE_SIZE, TEXTURE_SIZE - 1);
      return {
        ...own,
        texture,
        corners: corners.map(({ vertex, u, v }) => ({
          vertex,
          u: inside(u, column),
          v: inside(v, row),
        })) as Triangle['corners'],
      };
    }),
    textures,
  };
}

/** Where the game has the model of a Guardian Force, and the textures that it needs. */
interface Summon {
  /** The number of the file, or the number of the magic if the model is in the file with its code. */
  file?: number;
  magic?: number;
  /** The position of the model in the file. */
  at?: number;
  /** The files with images in the format TIM. */
  images?: number[];
  packs?: {
    /** The positions of the list of rectangles, and of the packs in the file of the code. */
    places: number;
    count: number;
    inCode: number[];
    files?: number[];
    /** The files that have only the pixels of a texture, by the number of its rectangle. */
    pixels?: Record<number, number>;
  };
  animation: number;
  /** The frames that repeat, if the complete animation has a jump. */
  part?: [first: number, last: number];
  /** The frames go forth and back. */
  returns?: boolean;
}

export const SUMMONS: Record<string, Summon> = {
  quezacotl: { file: 513, images: [509, 510], animation: 2 },
  shiva: { file: 545, images: [544], animation: 2 },
  siren: { file: 426, images: [424, 425], animation: 2 },
  carbuncle: {
    magic: 278,
    at: 0x8008,
    animation: 0,
    part: [24, 44],
    returns: true,
  },
  leviathan: {
    file: 371,
    at: 0xd4,
    packs: {
      places: 0x12fc8,
      count: 26,
      inCode: [0x13ae0, 0x18cf0],
      pixels: { 3: 369, 4: 370 },
    },
    magic: 6,
    animation: 1,
    part: [27, 44],
    returns: true,
  },
  pandemona: { file: 723, images: [720, 721], animation: 0, part: [68, 187] },
  alexander: {
    magic: 204,
    at: 0x2e204,
    packs: {
      places: 0x1199c,
      count: 34,
      inCode: [0x124f8, 0x260cc],
      files: [629, 630],
    },
    animation: 2,
    returns: true,
  },
  doomtrain: { file: 557, images: [556], animation: 0 },
  cactuar: { magic: 199, at: 0x1808c, animation: 1, part: [1, 5] },
  tonberry: { magic: 90, at: 0xe29c, animation: 1 },
  eden: {
    magic: 206,
    at: 0x1f098,
    packs: {
      places: 0x18424,
      count: 152,
      inCode: [0x19644, 0x36a90],
      files: [651],
    },
    animation: 0,
  },
};

/** The first number is the count of the sections, or the size of the model if it is in a pack. */
const sectionsOf = (data: Buffer) =>
  range(3, (i) => data.subarray(data.readUInt32LE(4 + 4 * i)));

/** The frames of an animation that repeats without a jump. */
function repeated<T>(frames: T[], { part, returns }: Summon): T[] {
  const shown = part ? frames.slice(part[0], part[1] + 1) : frames;
  return returns ? [...shown, ...shown.slice(1, -1).reverse()] : shown;
}

export function readSummon(disc: Disc, summon: Summon): Model {
  const { file, magic, at = 0, images = [], packs, animation } = summon;
  const files = battleFiles(disc.rootFile(ROOT_FILE.battleCode));
  const read = (number: number) => disc.read(...files[number]);
  const code =
    magic === undefined ? null : unlzs(read(FIRST_CODE_FILE + magic));
  const memory = new VideoMemory();
  if (code && !packs) writeImages(memory, code);
  for (const image of images) writeImages(memory, read(image));
  if (code && packs) {
    const places = range(packs.count, (i) =>
      rectangleAt(code, packs.places + RECTANGLE_SIZE * i),
    );
    for (const pack of [
      ...packs.inCode.map((offset) => code.subarray(offset)),
      ...(packs.files ?? []).map(read),
    ])
      writePack(memory, pack, places);
    for (const [place, pixels] of Object.entries(packs.pixels ?? {}))
      memory.write(places[Number(place)], read(pixels));
  }
  const source = file === undefined ? code : read(file);
  if (!source) throw new Error('A summon needs a file or a magic');
  const [skeleton, geometry, animations] = sectionsOf(source.subarray(at));
  const { vertices, triangles } = readGeometry(geometry);
  return {
    vertices,
    frames: repeated(
      readFrames(animations, animation, readBones(skeleton)),
      summon,
    ),
    ...withTextures(triangles, memory),
  };
}
