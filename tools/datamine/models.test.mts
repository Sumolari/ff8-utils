import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BitReader,
  idleAnimation,
  modelFile,
  readModel,
  textureImage,
} from './models.mts';

const words = (...values: number[]) =>
  Buffer.from(Uint16Array.from(values.map((value) => value & 0xffff)).buffer);
const longs = (...values: number[]) =>
  Buffer.from(Uint32Array.from(values).buffer);

/** Each pair is a value and its number of bits. The lowest bit is the first one. */
function bits(...pairs: [value: number, count: number][]) {
  const all = pairs.flatMap(([value, count]) =>
    Array.from({ length: count }, (_, i) => (value >> i) & 1),
  );
  const out = Buffer.alloc(Math.ceil(all.length / 8));
  all.forEach((bit, i) => {
    out[i >> 3] |= bit << (i & 7);
  });
  return out;
}

const bone = (parent: number, size: number) =>
  Buffer.concat([words(parent, size), Buffer.alloc(44)]);
const NO_MOVEMENT: [number, number][] = [
  [0, 5],
  [0, 5],
  [0, 5],
];

/** Two bones and one square. In the second frame, the first bone does a quarter of a turn. */
function smallModel() {
  const skeleton = Buffer.concat([
    longs(2, 0, 0, 0),
    bone(0xffff, 2048),
    bone(0, 0),
  ]);
  const geometry = Buffer.concat([
    longs(1, 8),
    words(1, 1, 4, 0, 0, 0, 2048, 0, 0, 0, 2048, 0, 2048, 2048, 0),
    words(0),
    words(0, 1, 0, 0, 0, 0),
    words(0, 1, 2, 3, 0x0000, 0x3800, 0x007f, 0xfeaa, 0x7f00, 0x7f7f),
  ]);
  const animation = Buffer.concat([
    longs(1, 8),
    Buffer.from([2]),
    bits(
      ...NO_MOVEMENT,
      [0, 7],
      ...NO_MOVEMENT,
      [0, 2],
      [1, 1],
      [3, 2],
      [1024, 12],
      [0, 4],
    ),
  ]);
  const palette = Buffer.alloc(512);
  palette.writeUInt16LE(31, 2);
  const texture = Buffer.concat([
    longs(1, 8),
    longs(16, 9, 524),
    Buffer.alloc(8),
    palette,
    longs(12 + 128 * 128),
    Buffer.alloc(8),
    Buffer.alloc(128 * 128, 1),
  ]);
  const empty = Buffer.alloc(8);
  const sections = [
    skeleton,
    geometry,
    animation,
    empty,
    empty,
    empty,
    empty,
    empty,
    empty,
    empty,
    texture,
  ];
  let position = 4 * 13;
  const positions = [position];
  for (const { length } of sections) {
    position += length;
    positions.push(position);
  }
  return Buffer.concat([longs(11, ...positions), ...sections]);
}

const contentsOf = (file: Buffer) => {
  const size = file.readUInt32LE(12);
  return {
    json: JSON.parse(file.subarray(20, 20 + size).toString()),
    binary: file.subarray(28 + size),
  };
};

describe('bits of an animation', () => {
  it('start from the lowest one and have a sign', () => {
    const reader = new BitReader(bits([3, 3], [-2, 6], [-2048, 12]));
    expect([reader.read(3), reader.read(6), reader.read(12)]).toEqual([
      3, -2, -2048,
    ]);
  });
});

describe('animation of an enemy that waits', () => {
  const sequence = (...code: number[]) =>
    Buffer.concat([words(2, 0, 6), Buffer.from(code), Buffer.alloc(8)]);

  it('comes from the sequence 1', () => {
    expect(idleAnimation(sequence(0xa3, 0x0a, 0xe6, 0xff))).toBe(10);
    expect(idleAnimation(sequence(0xa3, 0xa0, 0x01, 0xa1))).toBe(1);
  });

  it('is the first one without that sequence', () => {
    expect(idleAnimation(words(2, 0, 0))).toBe(0);
  });
});

describe('model', () => {
  const model = readModel(smallModel());
  if (!model) throw new Error('The model is not correct.');

  it('has two triangles for each square', () => {
    expect(
      model.triangles.map(({ corners }) => corners.map(({ vertex }) => vertex)),
    ).toEqual([
      [0, 3, 1],
      [0, 2, 3],
    ]);
    expect(model.triangles[0]).toMatchObject({
      texture: 0,
      isSeeThrough: true,
    });
    expect(model.vertices[1]).toEqual({ position: [-1, -0, 0], bone: 1 });
  });

  it('moves each bone with its parent', () => {
    const [first, second] = model.frames.map(([, child]) => child.translation);
    [0, 0, -1].forEach((value, i) => {
      expect(first[i]).toBeCloseTo(value);
    });
    [1, 0, 0].forEach((value, i) => {
      expect(second[i]).toBeCloseTo(value);
    });
  });

  it('has the colors of the palette', () => {
    expect([...model.textures[0].subarray(0, 4)]).toEqual([255, 0, 0, 255]);
    expect(textureImage(model).subarray(1, 4).toString()).toBe('PNG');
  });

  it('does not exist in a file without all the sections', () => {
    expect(readModel(longs(2, 0, 0))).toBeNull();
  });
});

describe('glTF file', () => {
  it.each([
    ['small model', () => modelFile(readModel(smallModel()) as never)],
    [
      'Tonberry',
      () => readFileSync(join(import.meta.dirname, 'output/models/56.glb')),
    ],
  ])('is correct: %s', (_, read) => {
    const file = read();
    expect(file.subarray(0, 4).toString()).toBe('glTF');
    expect(file.readUInt32LE(8)).toBe(file.length);
    const { json, binary } = contentsOf(file);
    expect(binary.length).toBe(json.buffers[0].byteLength);
    const bytesOf = (accessor: number) => {
      const { byteOffset, byteLength } =
        json.bufferViews[json.accessors[accessor].bufferView];
      return binary.subarray(byteOffset, byteOffset + byteLength);
    };
    for (const { attributes, indices } of json.meshes[0].primitives) {
      const { count } = json.accessors[attributes.POSITION];
      const bytes = bytesOf(indices);
      for (let i = 0; i < bytes.length; i += 2)
        expect(bytes.readUInt16LE(i)).toBeLessThan(count);
      expect(Math.max(...bytesOf(attributes.JOINTS_0))).toBeLessThan(
        json.skins[0].joints.length,
      );
    }
  });
});
