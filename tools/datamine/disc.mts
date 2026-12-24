// Read files from a raw PlayStation disc image (MODE2/2352) of Final Fantasy VIII.
import { openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';

const RAW_SECTOR = 2352;
const SECTOR = 2048;
const SECTOR_HEADER = 24;
const EXECUTABLE_SECTOR = 24;
const EXECUTABLE_SIZE = 1642496;
const ROOT_TABLE_SECTOR = 831;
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

export class Disc {
  readonly #file: number;
  readonly #root: FileEntry[];

  constructor(folder: string, number: number) {
    const names = readdirSync(folder).filter(
      (name) => name.includes(`Disc ${number}`) && name.endsWith('.bin'),
    );
    if (names.length !== 1) {
      throw new Error(
        `Expected one .bin file for disc ${number} in ${folder}, found ${names.length}`,
      );
    }
    this.#file = openSync(join(folder, names[0]), 'r');
    const table = this.read(ROOT_TABLE_SECTOR, ROOT_FILE_COUNT * 8);
    this.#root = Array.from({ length: ROOT_FILE_COUNT }, (_, i) =>
      fileEntry(table, i * 8),
    );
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

  executable(): Buffer {
    return this.read(EXECUTABLE_SECTOR, EXECUTABLE_SIZE);
  }
}

export function fileEntry(data: Buffer, offset: number): FileEntry {
  return [data.readUInt32LE(offset), data.readUInt32LE(offset + 4)];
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
