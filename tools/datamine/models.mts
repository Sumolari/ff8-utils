// Read the 3D models of the enemies and write them as glTF binary files (.glb).
// The format: "Battle/Model Sections" in https://github.com/HobbitDur/FF8ModdingWiki
import { indexedPixels, pngImage } from './images.mts';

const SECTION_COUNT = 11;
const [SKELETON, GEOMETRY, ANIMATION, SEQUENCES, TEXTURES] = [1, 2, 3, 5, 11];
const BONE_SIZE = 48;
const NO_PARENT = 0xffff;
const UNITS = 2048;
const ROOT_UNITS = 204.8;
const NEUTRAL_SCALE = 1024;
const TURN = 4096;
export const FRAMES_PER_SECOND = 15;

export const TEXTURE_SIZE = 128;
export const PALETTE_COLORS = 256;
const FIRST_PALETTE_ROW = 224;
const SEE_THROUGH = 0xfe00;

export type Vector = [x: number, y: number, z: number];
/** The rows of a 3×3 matrix. */
export type Matrix = [Vector, Vector, Vector];

interface Bone {
  parent: number;
  length: number;
}

/** The place of a bone in the world. Its children do not get its scale from this matrix. */
export interface Pose {
  translation: Vector;
  rotation: Matrix;
  scale: Vector;
}

interface Corner {
  vertex: number;
  u: number;
  v: number;
}

export interface Triangle {
  corners: [Corner, Corner, Corner];
  texture: number;
  isSeeThrough: boolean;
}

/** A triangle with the place of its palette and of its texture in the video memory, as the game writes them. */
export interface PlacedTriangle extends Triangle {
  palette: number;
  page: number;
}

interface Vertex {
  position: Vector;
  bone: number;
}

export interface Model {
  vertices: Vertex[];
  triangles: Triangle[];
  /** The poses of all the bones for each frame of the animation that repeats while the enemy waits. */
  frames: Pose[][];
  textures: Buffer[];
}

export const range = <T,>(length: number, create: (index: number) => T) =>
  Array.from({ length }, (_, index) => create(index));

/** The bits go from the lowest one of each byte. All the values have a sign. */
export class BitReader {
  readonly #data: Buffer;
  #position: number;

  constructor(data: Buffer, byte = 0) {
    this.#data = data;
    this.#position = byte * 8;
  }

  read(count: number): number {
    let value = 0;
    for (let bit = 0; bit < count; bit++, this.#position++) {
      const byte = this.#data[this.#position >> 3] ?? 0;
      value |= ((byte >> (this.#position & 7)) & 1) << bit;
    }
    return value >> (count - 1) ? value - 2 ** count : value;
  }

  #readWithSize(sizes: number[]) {
    return this.read(sizes[this.read(2) & 3]);
  }

  hasNext() {
    return this.read(1) !== 0;
  }

  movement() {
    return this.#readWithSize([3, 6, 9, 16]);
  }

  rotation() {
    return this.hasNext() ? this.#readWithSize([3, 6, 8, 12]) : 0;
  }

  scale() {
    return this.hasNext() ? (this.read(16) + NEUTRAL_SCALE) / NEUTRAL_SCALE : 1;
  }
}

export const multiply = (a: Matrix, b: Matrix) =>
  a.map((row) =>
    [0, 1, 2].map((column) =>
      row.reduce((sum, value, i) => sum + value * b[i][column], 0),
    ),
  ) as Matrix;

function rotationOf(angles: Vector): Matrix {
  const [x, y, z] = angles.map((angle) => (angle / TURN) * 2 * Math.PI);
  const [sx, sy, sz] = [x, y, z].map(Math.sin);
  const [cx, cy, cz] = [x, y, z].map(Math.cos);
  const aroundX: Matrix = [
    [1, 0, 0],
    [0, cx, sx],
    [0, -sx, cx],
  ];
  const aroundY: Matrix = [
    [cy, 0, -sy],
    [0, 1, 0],
    [sy, 0, cy],
  ];
  const aroundZ: Matrix = [
    [cz, -sz, 0],
    [sz, cz, 0],
    [0, 0, 1],
  ];
  return multiply(multiply(aroundY, aroundX), aroundZ);
}

export function readBones(data: Buffer): Bone[] {
  return range(data[0], (i) => ({
    parent: data.readUInt16LE(16 + BONE_SIZE * i),
    length: data.readInt16LE(18 + BONE_SIZE * i) / UNITS,
  }));
}

/** Half a turn, because the enemies of the files look away from the camera. */
const TO_CAMERA: Matrix = [
  [-1, 0, 0],
  [0, 1, 0],
  [0, 0, -1],
];

function posesOf(
  bones: Bone[],
  root: Vector,
  angles: Vector[],
  scales: Vector[],
): Pose[] {
  const poses: Pose[] = [];
  bones.forEach(({ parent }, i) => {
    const local = rotationOf(angles[i]);
    if (parent === NO_PARENT) {
      const [x, y, z] = root.map((value) => value / ROOT_UNITS);
      poses.push({
        translation: [x, -y, -z],
        rotation: multiply(TO_CAMERA, local),
        scale: scales[i],
      });
      return;
    }
    const { translation, rotation, scale } = poses[parent];
    const length = bones[parent].length * scale[2];
    poses.push({
      translation: translation.map(
        (value, axis) => value + rotation[axis][2] * length,
      ) as Vector,
      rotation: multiply(rotation, local),
      scale: scales[i].map((value, axis) => value * scale[axis]) as Vector,
    });
  });
  return poses;
}

/** Each frame has the changes from the previous one, but the scales are complete values. */
export function readFrames(
  data: Buffer,
  animation: number,
  bones: Bone[],
): Pose[][] {
  const start = data.readUInt32LE(4 + 4 * animation);
  const bits = new BitReader(data, start + 1);
  const root: Vector = [0, 0, 0];
  const angles = bones.map((): Vector => [0, 0, 0]);
  return range(data[start], () => {
    for (const axis of root.keys()) {
      root[axis] += bits.movement();
    }
    const hasScales = bits.hasNext();
    const scales = angles.map((angle): Vector => {
      for (const axis of angle.keys()) {
        angle[axis] += bits.rotation();
      }
      return hasScales ? [bits.scale(), bits.scale(), bits.scale()] : [1, 1, 1];
    });
    return posesOf(bones, root, angles, scales);
  });
}

const BASE_SEQUENCE = 1;
const SET_BASE_SEQUENCE = 0xa3;
const PLAY_WITHOUT_PAUSE = 0xa0;

/** The enemy repeats its sequence 1 while it waits. Without it, the first animation repeats. */
export function idleAnimation(data: Buffer): number {
  const start = data.readUInt16LE(2 + 2 * BASE_SEQUENCE);
  if (!start || data.readUInt16LE(0) <= BASE_SEQUENCE) {
    return 0;
  }
  const code = data.subarray(start, start + 8);
  const [next, animation] = code.subarray(code.indexOf(SET_BASE_SEQUENCE) + 1);
  return next === PLAY_WITHOUT_PAUSE ? animation : next;
}

export function readGeometry(data: Buffer) {
  const vertices: Vertex[] = [];
  const triangles: PlacedTriangle[] = [];
  for (const object of range(data.readUInt32LE(0), (i) => 4 + 4 * i)) {
    let at = data.readUInt32LE(object);
    const firstVertex = vertices.length;
    const groups = data.readUInt16LE(at);
    at += 2;
    for (let group = 0; group < groups; group++) {
      const bone = data.readUInt16LE(at);
      const count = data.readUInt16LE(at + 2);
      at += 4;
      for (let i = 0; i < count; i++, at += 6) {
        const [x, y, z] = [0, 2, 4].map(
          (o) => data.readInt16LE(at + o) / UNITS,
        );
        vertices.push({ position: [-x, -y, z], bone });
      }
    }
    at += (4 - (at % 4)) % 4;
    const [triangleCount, quadCount] = [0, 2].map((o) =>
      data.readUInt16LE(at + o),
    );
    at += 12;

    const corner = (index: number, uv: number): Corner => ({
      vertex: firstVertex + (data.readUInt16LE(at + index) & 0xfff),
      u: data[at + uv],
      v: data[at + uv + 1],
    });
    const add = (...corners: Triangle['corners']) =>
      triangles.push({
        corners,
        texture: (data.readUInt16LE(at + 10) >> 6) - FIRST_PALETTE_ROW,
        palette: data.readUInt16LE(at + 10),
        page: data.readUInt16LE(at + 14),
        isSeeThrough: (data.readUInt16LE(at + 14) & SEE_THROUGH) !== 0,
      });
    for (let i = 0; i < triangleCount; i++, at += 16) {
      add(corner(0, 8), corner(4, 6), corner(2, 12));
    }
    for (let i = 0; i < quadCount; i++, at += 20) {
      const [a, b, c, d] = [
        corner(0, 8),
        corner(2, 12),
        corner(4, 16),
        corner(6, 18),
      ];
      add(a, d, b);
      add(a, c, d);
    }
  }
  return { vertices, triangles };
}

/** Return the RGBA pixels of a texture. */
export function readTexture(data: Buffer): Buffer {
  const image = 8 + data.readUInt32LE(8);
  return indexedPixels(
    data.subarray(20, 20 + 2 * PALETTE_COLORS),
    data.subarray(image + 12, image + 12 + TEXTURE_SIZE * TEXTURE_SIZE),
  );
}

export function readModel(data: Buffer): Model | null {
  if (data.readUInt32LE(0) !== SECTION_COUNT) {
    return null;
  }
  const section = (number: number) =>
    data.subarray(
      data.readUInt32LE(4 * number),
      data.readUInt32LE(4 * number + 4),
    );
  const bones = readBones(section(SKELETON));
  const textures = section(TEXTURES);
  return {
    ...readGeometry(section(GEOMETRY)),
    frames: readFrames(
      section(ANIMATION),
      idleAnimation(section(SEQUENCES)),
      bones,
    ),
    textures: range(textures.readUInt32LE(0), (i) =>
      readTexture(textures.subarray(textures.readUInt32LE(4 + 4 * i))),
    ),
  };
}

/** All the textures of a model in one PNG image, one below the other. */
export const textureImage = ({ textures }: Model): Buffer =>
  pngImage(TEXTURE_SIZE, Buffer.concat(textures));

function quaternionOf([a, b, c]: Matrix): number[] {
  const parts = [
    1 + a[0] - b[1] - c[2],
    1 - a[0] + b[1] - c[2],
    1 - a[0] - b[1] + c[2],
    1 + a[0] + b[1] + c[2],
  ];
  const largest = parts.indexOf(Math.max(...parts));
  const values = [
    [parts[0], a[1] + b[0], a[2] + c[0], c[1] - b[2]],
    [a[1] + b[0], parts[1], b[2] + c[1], a[2] - c[0]],
    [a[2] + c[0], b[2] + c[1], parts[2], b[0] - a[1]],
    [c[1] - b[2], a[2] - c[0], b[0] - a[1], parts[3]],
  ][largest];
  return values.map((value) => value / (2 * Math.sqrt(parts[largest])));
}

const COMPONENTS = {
  float: { type: 5126, array: Float32Array },
  short: { type: 5122, array: Int16Array },
  index: { type: 5123, array: Uint16Array },
  byte: { type: 5121, array: Uint8Array },
};
const TYPES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** Collects the binary part of a glTF file. */
class GltfData {
  readonly #parts: Buffer[] = [];
  #size = 0;
  readonly bufferViews: object[] = [];
  readonly accessors: object[] = [];

  addView(content: Buffer): number {
    const padding = Buffer.alloc((4 - (content.length % 4)) % 4);
    this.bufferViews.push({
      buffer: 0,
      byteOffset: this.#size,
      byteLength: content.length,
    });
    this.#parts.push(content, padding);
    this.#size += content.length + padding.length;
    return this.bufferViews.length - 1;
  }

  add(
    values: number[],
    type: keyof typeof TYPES,
    component: keyof typeof COMPONENTS,
    options: object = {},
  ): number {
    const { type: componentType, array } = COMPONENTS[component];
    const typed = new array(values);
    this.accessors.push({
      bufferView: this.addView(Buffer.from(typed.buffer)),
      componentType,
      count: values.length / TYPES[type],
      type,
      ...options,
    });
    return this.accessors.length - 1;
  }

  content(): Buffer {
    return Buffer.concat(this.#parts);
  }
}

function glb(json: object, content: Buffer): Buffer {
  const text = Buffer.from(JSON.stringify(json));
  const chunk = (type: string, body: Buffer, fill: number) => {
    const padding = Buffer.alloc((4 - (body.length % 4)) % 4, fill);
    const header = Buffer.alloc(8);
    header.writeUInt32LE(body.length + padding.length);
    header.write(type, 4, 'latin1');
    return Buffer.concat([header, body, padding]);
  };
  const chunks = [chunk('JSON', text, 0x20), chunk('BIN\0', content, 0)];
  const header = Buffer.alloc(12);
  header.write('glTF', 'latin1');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + chunks[0].length + chunks[1].length, 8);
  return Buffer.concat([header, ...chunks]);
}

const bounds = (values: number[], size: number) => {
  const axes = range(size, (axis) =>
    values.filter((_, i) => i % size === axis),
  );
  return {
    min: axes.map((axis) => axis.reduce((a, b) => Math.min(a, b))),
    max: axes.map((axis) => axis.reduce((a, b) => Math.max(a, b))),
  };
};

function primitive(data: GltfData, model: Model, triangles: Triangle[]) {
  const corners = new Map<string, number>();
  const [positions, uvs, joints, weights]: number[][] = [[], [], [], []];
  const indices = triangles.flatMap(({ corners: all, texture }) =>
    all.map(({ vertex, u, v }) => {
      const key = [vertex, texture, u, v].join();
      const known = corners.get(key);
      if (known !== undefined) {
        return known;
      }
      const { position, bone } = model.vertices[vertex];
      positions.push(...position.map(Math.fround));
      // The coordinates are the ones of a pixel, so they point at its center.
      uvs.push(
        ((u % TEXTURE_SIZE) + 0.5) / TEXTURE_SIZE,
        (texture + ((v % TEXTURE_SIZE) + 0.5) / TEXTURE_SIZE) /
          model.textures.length,
      );
      joints.push(bone, 0, 0, 0);
      weights.push(255, 0, 0, 0);
      corners.set(key, corners.size);
      return corners.size - 1;
    }),
  );
  return {
    attributes: {
      POSITION: data.add(positions, 'VEC3', 'float', bounds(positions, 3)),
      TEXCOORD_0: data.add(uvs, 'VEC2', 'float'),
      JOINTS_0: data.add(joints, 'VEC4', 'byte'),
      WEIGHTS_0: data.add(weights, 'VEC4', 'byte', { normalized: true }),
    },
    indices: data.add(indices, 'SCALAR', 'index'),
  };
}

const ROTATION_UNITS = 32767;

/**
 * The bones have no parent in the file: a glTF child gets the scale of its parent before its own
 * rotation, and in the game it gets it after.
 */
function animation(data: GltfData, frames: Pose[][]) {
  // The first frame is also the last one, so the movement has no jump.
  const loop = [...frames, frames[0]];
  const times = loop.map((_, i) => Math.fround(i / FRAMES_PER_SECOND));
  const input = data.add(times, 'SCALAR', 'float', bounds(times, 1));
  const samplers: object[] = [];
  const channels: object[] = [];
  const track = (node: number, path: string, output: number) => {
    channels.push({ sampler: samplers.length, target: { node, path } });
    samplers.push({ input, output });
  };
  for (const bone of frames[0].keys()) {
    const poses = loop.map((pose) => pose[bone]);
    const vectors = (key: 'translation' | 'scale') =>
      data.add(
        poses.flatMap((pose) => pose[key]),
        'VEC3',
        'float',
      );
    track(bone, 'translation', vectors('translation'));
    track(
      bone,
      'rotation',
      data.add(
        poses.flatMap(({ rotation }) =>
          quaternionOf(rotation).map((value) =>
            Math.round(value * ROTATION_UNITS),
          ),
        ),
        'VEC4',
        'short',
        { normalized: true },
      ),
    );
    if (poses.some(({ scale }) => scale.some((value) => value !== 1))) {
      track(bone, 'scale', vectors('scale'));
    }
  }
  return { name: 'idle', samplers, channels };
}

export function modelFile(model: Model): Buffer {
  const data = new GltfData();
  const image = data.addView(textureImage(model));
  const material = (name: string, options: object) => ({
    name,
    pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0 },
    extensions: { KHR_materials_unlit: {} },
    ...options,
  });
  const [solid, seeThrough] = [false, true].map((isSeeThrough) =>
    model.triangles.filter((face) => face.isSeeThrough === isSeeThrough),
  );
  const primitives = [solid, seeThrough].flatMap((faces, index) =>
    faces.length ? [{ ...primitive(data, model, faces), material: index }] : [],
  );
  const bones = model.frames[0];
  const joints = [...bones.keys()];
  const json = {
    asset: { version: '2.0', generator: 'ff8-utils' },
    extensionsUsed: ['KHR_materials_unlit'],
    scene: 0,
    scenes: [{ nodes: [...joints, bones.length] }],
    nodes: [
      ...bones.map(({ translation, rotation, scale }) => ({
        translation,
        rotation: quaternionOf(rotation),
        scale,
      })),
      { mesh: 0, skin: 0 },
    ],
    skins: [{ joints }],
    meshes: [{ primitives }],
    materials: [
      material('solid', { alphaMode: 'MASK' }),
      // The game adds the color of these faces to the color behind them, but glTF cannot say it.
      material('additive', { alphaMode: 'BLEND' }),
    ],
    textures: [{ source: 0, sampler: 0 }],
    images: [{ bufferView: image, mimeType: 'image/png' }],
    samplers: [
      { magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 },
    ],
    animations: [animation(data, model.frames)],
    bufferViews: data.bufferViews,
    accessors: data.accessors,
  };
  const content = data.content();
  return glb({ ...json, buffers: [{ byteLength: content.length }] }, content);
}
