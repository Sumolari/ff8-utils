// Decode the script and the random encounters of a field.
import { type Disc, findFileTables, unlzs } from './disc.mts';
import type { Instruction } from './story.mts';

const SECTIONS = [
  'inf',
  'ca',
  'id',
  'map',
  'msk',
  'rat',
  'mrt',
  'akao',
  'msd',
  'pmd',
  'jsm',
  'end',
] as const;
const HEADER_SIZE = 4 * SECTIONS.length;
const FIELD_CODE = 2;
const FIELD_ID_COUNT = 910;
/** The numbers 0 to 71 are the entrances of the world map. */
export const FIRST_FIELD_ID = 72;
const FILES_PER_FIELD = 3;
const NAME_SIZE = 9;
const EMPTY_SCRIPT_SIZE = 8;

const GATEWAY_OFFSET = 100;
const GATEWAY_SIZE = 32;
const GATEWAY_COUNT = 12;
const GATEWAY_TARGET = 18;
const UNUSED_GATEWAY = 0x7fff;

export type FieldSections = Record<(typeof SECTIONS)[number], Buffer>;
export interface FieldData {
  name: string;
  parts: FieldSections;
}
/** Method 0 of an entity prepares it. */
export interface Script {
  entity: number;
  method: number;
  code: Instruction[];
}

export function readWords(data: Buffer, offset: number, amount: number) {
  return Array.from({ length: amount }, (_, i) =>
    data.readUInt16LE(offset + 2 * i),
  );
}

function sections(data: Buffer): FieldSections | null {
  if (data.length < HEADER_SIZE) {
    return null;
  }
  const first = data.readUInt32LE(0);
  const offsets = SECTIONS.map(
    (_, i) => data.readUInt32LE(4 * i) - first + HEADER_SIZE,
  );
  offsets.push(data.length);
  if (offsets.some((offset, i) => offset > offsets[i + 1])) {
    return null;
  }
  return Object.fromEntries(
    SECTIONS.map((name, i) => [
      name,
      data.subarray(offsets[i], offsets[i + 1]),
    ]),
  ) as FieldSections;
}

function instruction(word: number): Instruction {
  return word >>> 24
    ? { opcode: word >>> 24, argument: (word << 8) >> 8 }
    : { opcode: word, argument: null };
}

/** Return the numbers of the fields to which the door lines of a field go. */
export function gateways(inf: Buffer): Set<number> {
  const targets = Array.from({ length: GATEWAY_COUNT }, (_, i) =>
    inf.readUInt16LE(GATEWAY_OFFSET + GATEWAY_SIZE * i + GATEWAY_TARGET),
  );
  return new Set(targets.filter((target) => target !== UNUSED_GATEWAY));
}

export function scripts(jsm: Buffer): Script[] {
  const [positions, start] = readWords(jsm, 4, 2);
  const entities = readWords(jsm, 8, (positions - 8) >> 1);
  const methods = readWords(jsm, positions, (start - positions) >> 1).map(
    (position) => position & 0x7fff,
  );
  const code = Array.from({ length: (jsm.length - start) >> 2 }, (_, i) =>
    instruction(jsm.readUInt32LE(start + 4 * i)),
  );
  const limits = [
    ...new Set([...methods.filter((p, i) => p || !i), code.length]),
  ].sort((a, b) => a - b);
  return entities.flatMap((word, entity) => {
    const first = word >> 7;
    const count = word & 127;
    return methods
      .slice(first, first + count + 1)
      .map((position, method) => ({ position, method }))
      .filter(({ position }) => position < code.length)
      .map(({ position, method }) => ({
        entity,
        method,
        code: code.slice(
          position,
          limits.find((limit) => limit > position),
        ),
      }));
  });
}

/** Return the fields that are on this disc, by field ID. */
export function loadFields(disc: Disc): Map<number, FieldData> {
  const code = unlzs(disc.rootFile(FIELD_CODE));
  const { offset, files } = findFileTables(code, 100).reduce((a, b) =>
    b.files.length > a.files.length ? b : a,
  );
  const cache = new Map<number, FieldData | null>();
  const out = new Map<number, FieldData>();
  const indexes = readWords(code, offset + 8 * files.length, FIELD_ID_COUNT);
  for (const [i, index] of indexes.entries()) {
    if (!index) {
      continue; // File 0 is a placeholder for the fields that are on other discs.
    }
    let found = cache.get(index);
    if (found === undefined) {
      const parts = sections(
        unlzs(disc.read(...files[index * FILES_PER_FIELD + 1])),
      );
      const name = parts?.inf.toString('latin1', 0, NAME_SIZE).split('\0')[0];
      found = parts && { name: name ?? '', parts };
      cache.set(index, found);
    }
    if (found && found.parts.jsm.length > EMPTY_SCRIPT_SIZE) {
      out.set(i + FIRST_FIELD_ID, found);
    }
  }
  return out;
}
