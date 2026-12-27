// Read files from a raw PlayStation disc image (MODE2/2352) of Final Fantasy VIII.
import { openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';

const RAW_SECTOR = 2352;
const SECTOR = 2048;
const SECTOR_HEADER = 24;
/** The directory of the disc (ISO 9660). */
const DESCRIPTOR_SECTOR = 16;
const ROOT_DIRECTORY = 156;
const EXECUTABLE_NAME = /^S[CL][A-Z]{2}_\d{3}\.\d{2};1$/;
const IMAGE_NAME = /^FF8DISC\d\.IMG;1$/;
const ROOT_FILE_COUNT = 133;
const FIRST_FILE_SECTOR = 800;
const SECTOR_LIMIT = 360000;
const FILE_SIZE_LIMIT = 1 << 27;

export type FileEntry = [sector: number, size: number];
export interface FileTable {
  offset: number;
  files: FileEntry[];
}

/** Decompress the LZSS variant of the game: a u32 size, then flags, literals and references. */
export function unlzs(data: Buffer): Buffer {
  const end = Math.min(data.length, 4 + data.readUInt32LE(0));
  const window = new Uint8Array(4096);
  let out = Buffer.allocUnsafe(end * 4);
  let size = 0;
  let cursor = 0xfee;
  let i = 4;
  while (i < end) {
    const flags = data[i++];
    if (size + 8 * 18 > out.length) {
      out = Buffer.concat([out], out.length * 2);
    }
    for (let bit = 0; bit < 8 && i < end; bit++) {
      if ((flags >> bit) & 1) {
        const byte = data[i++];
        window[cursor] = byte;
        out[size++] = byte;
        cursor = (cursor + 1) & 4095;
        continue;
      }
      if (i + 1 >= end) {
        break;
      }
      const start = data[i] | ((data[i + 1] & 0xf0) << 4);
      const length = (data[i + 1] & 15) + 3;
      i += 2;
      for (let offset = 0; offset < length; offset++) {
        const byte = window[(start + offset) & 4095];
        out[size++] = byte;
        window[cursor] = byte;
        cursor = (cursor + 1) & 4095;
      }
    }
  }
  return out.subarray(0, size);
}

/** The language of the discs of each region. The names of the files have the region. */
export const LANGUAGE_OF_REGION = {
  Spain: 'es',
  France: 'fr',
  Germany: 'de',
  USA: 'en',
  Italy: 'it',
  'Japan, Asia': 'ja',
} as const;
export type Region = keyof typeof LANGUAGE_OF_REGION;

interface Layout {
  /** The sector of the table of the files in the image. */
  tableSector: number;
  /** The position of a file that only the Japanese version has. */
  extraFile?: number;
  /** The Japanese version has a smaller file between the map of the world and its code. */
  worldShift?: number;
}
const EUROPEAN_LAYOUT: Layout = { tableSector: 5 };
const LAYOUTS: Partial<Record<Region, Layout>> = {
  USA: { tableSector: 0 },
  'Japan, Asia': { tableSector: 0, extraFile: 10, worldShift: 1 },
};

export interface DiscSource {
  folder: string;
  region: Region;
}

const discFiles = ({ folder, region }: DiscSource, number: number) =>
  readdirSync(folder).filter(
    (name) =>
      name.includes(`(${region})`) &&
      name.includes(`Disc ${number}`) &&
      name.endsWith('.bin'),
  );

/** The regions with a first disc in the folder. */
export const regionsIn = (folder: string) =>
  (Object.keys(LANGUAGE_OF_REGION) as Region[]).filter(
    (region) => discFiles({ folder, region }, 1).length,
  );

export class Disc {
  readonly #file: number;
  readonly #executable: FileEntry;
  readonly #root: FileEntry[];
  /** The Japanese version has the refinements in this file. The other versions have them in the menu file. */
  readonly extraFile?: Buffer;
  readonly worldShift: number;

  constructor(source: DiscSource, number: number) {
    const { folder, region } = source;
    const names = discFiles(source, number);
    if (names.length !== 1) {
      throw new Error(
        `Expected one .bin file for disc ${number} (${region}) in ${folder}, found ${names.length}`,
      );
    }
    this.#file = openSync(join(folder, names[0]), 'r');
    this.#executable = this.#find(EXECUTABLE_NAME);
    const [image] = this.#find(IMAGE_NAME);
    const {
      tableSector,
      extraFile,
      worldShift = 0,
    } = LAYOUTS[region] ?? EUROPEAN_LAYOUT;
    this.worldShift = worldShift;
    const table = this.read(image + tableSector, (ROOT_FILE_COUNT + 1) * 8);
    const files = Array.from({ length: ROOT_FILE_COUNT + 1 }, (_, i) =>
      fileEntry(table, i * 8),
    );
    this.#root = files.filter((_, i) => i !== extraFile);
    if (extraFile) this.extraFile = this.read(...files[extraFile]);
  }

  #find(pattern: RegExp): FileEntry {
    const descriptor = this.read(DESCRIPTOR_SECTOR, SECTOR);
    const directory = this.read(...entryAt(descriptor, ROOT_DIRECTORY));
    for (let i = 0; directory[i]; i += directory[i]) {
      const name = directory.toString(
        'latin1',
        i + 33,
        i + 33 + directory[i + 32],
      );
      if (pattern.test(name)) return entryAt(directory, i);
    }
    throw new Error(`The disc has no file ${pattern}`);
  }

  read(sector: number, size: number): Buffer {
    const count = Math.ceil(size / SECTOR);
    const raw = Buffer.allocUnsafe(count * RAW_SECTOR);
    readSync(this.#file, raw, 0, raw.length, sector * RAW_SECTOR);
    const out = Buffer.allocUnsafe(count * SECTOR);
    for (let i = 0; i < count; i++) {
      const start = i * RAW_SECTOR + SECTOR_HEADER;
      raw.copy(out, i * SECTOR, start, start + SECTOR);
    }
    return out.subarray(0, size);
  }

  rootFile(index: number): Buffer {
    return this.read(...this.#root[index]);
  }

  rootSector(index: number): number {
    return this.#root[index][0];
  }

  executable(): Buffer {
    return this.read(...this.#executable);
  }
}

export function fileEntry(data: Buffer, offset: number): FileEntry {
  return [data.readUInt32LE(offset), data.readUInt32LE(offset + 4)];
}

/** An entry of the directory has the first sector and the size of a file. */
const entryAt = (directory: Buffer, offset: number): FileEntry => [
  directory.readUInt32LE(offset + 2),
  directory.readUInt32LE(offset + 10),
];

/** Return the position of a table from its first bytes. The position changes with the language. */
export function findTable(data: Buffer, start: string): number {
  const bytes = Buffer.from(start, 'hex');
  const position = data.indexOf(bytes);
  if (position < 0 || data.includes(bytes, position + 1)) {
    throw new Error(`The table ${start} is not in the file exactly one time`);
  }
  return position;
}

/** Find (sector, size) tables: each entry starts at the sector where the previous one stops. */
export function findFileTables(data: Buffer, minimum: number): FileTable[] {
  const words = Array.from({ length: data.length >> 2 }, (_, i) =>
    data.readUInt32LE(i * 4),
  );
  const tables: FileTable[] = [];
  let i = 0;
  while (i + 3 < words.length) {
    let end = i;
    while (
      end + 3 < words.length &&
      words[end] >= FIRST_FILE_SECTOR &&
      words[end] < SECTOR_LIMIT &&
      words[end + 1] > 0 &&
      words[end + 1] < FILE_SIZE_LIMIT &&
      words[end + 2] === words[end] + Math.ceil(words[end + 1] / SECTOR)
    ) {
      end += 2;
    }
    const count = (end - i) / 2 + 1;
    if (count >= minimum) {
      const files = Array.from(
        { length: count },
        (_, k): FileEntry => [words[i + 2 * k], words[i + 2 * k + 1]],
      );
      tables.push({ offset: i * 4, files });
    }
    i = end > i ? end + 2 : i + 1;
  }
  return tables;
}
