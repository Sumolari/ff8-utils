// Read the 3D models of the characters that are in the fields.
// The file of a field has a table of models at its start, and then the compressed models.
import { unlzs } from './disc.mts';
import {
  type Matrix,
  type Model,
  multiply,
  type Pose,
  range,
  readTexture,
  type Triangle,
  type Vector,
} from './models.mts';

const TABLE_SIZE = 0x800;
const END_OF_ENTRY = Buffer.from('eeeeeeee', 'hex');
const NAME_DISTANCE = 8;
const NAME_LENGTH = 4;

const TEXTURE_MARK = 16;
const TURN = 4096;
/** The result has approximately the size of the models of the enemies. */
const UNITS = 256;
const HEADER = {
  bones: 0,
  vertices: 1,
  faces: 3,
  groups: 5,
  bonesAt: 8,
  verticesAt: 9,
  facesAt: 11,
  groupsAt: 13,
  animationsAt: 14,
};
const BONE_SIZE = 64;
const VERTEX_SIZE = 8;
const FACE_SIZE = 64;
const FACE_VERTICES = 12;
const FACE_TEXTURE = 44;
const GROUP_SIZE = 8;
const FOUR_CORNERS = 0x2d010709;
const NO_PARENT = -1;

/** The number of the model in the table is the one that the scripts use. */
export function readCharacters(file: Buffer) {
  const out: { name: string; model: () => Model | null }[] = [];
  for (let at = 0; at + 8 < TABLE_SIZE; ) {
    const [offset, size] = [file.readUInt32LE(at), file.readUInt32LE(at + 4)];
    const end = file.indexOf(END_OF_ENTRY, at);
    if (!size || end < 0) break;
    const name = end - NAME_DISTANCE;
    out.push({
      name: file.toString('latin1', name, name + NAME_LENGTH),
      model: () => readCharacter(unlzs(file.subarray(offset))),
    });
    at = end + END_OF_ENTRY.length;
  }
  return out;
}

/** The files have the head at the left, and the site has it at the top. */
const TO_CAMERA: Matrix = [
  [0, -1, 0],
  [-1, 0, 0],
  [0, 0, -1],
];

function rotationOf(angles: number[]): Matrix {
  const [x, y, z] = angles.map((angle) => (angle / TURN) * 2 * Math.PI);
  const [sx, sy, sz] = [x, y, z].map(Math.sin);
  const [cx, cy, cz] = [x, y, z].map(Math.cos);
  const aroundX: Matrix = [
    [1, 0, 0],
    [0, cx, -sx],
    [0, sx, cx],
  ];
  const aroundY: Matrix = [
    [cy, 0, sy],
    [0, 1, 0],
    [-sy, 0, cy],
  ];
  const aroundZ: Matrix = [
    [cz, -sz, 0],
    [sz, cz, 0],
    [0, 0, 1],
  ];
  return multiply(multiply(aroundX, aroundY), aroundZ);
}

/** Each axis has 12 bits: 8 in its own byte, and the 2 highest ones in the last byte. */
const anglesAt = (data: Buffer, at: number) =>
  range(
    3,
    (axis) =>
      (data[at + axis] << 2) | (((data[at + 3] >> (2 * axis)) & 3) << 10),
  );

function readCharacter(file: Buffer): Model | null {
  const textures: Buffer[] = [];
  let start = 0;
  while (file.readUInt32LE(start) === TEXTURE_MARK) {
    textures.push(readTexture(file.subarray(start)));
    const image = start + 8 + file.readUInt32LE(start + 8);
    start = image + file.readUInt32LE(image);
  }
  const data = file.subarray(start);
  const header = (key: keyof typeof HEADER) =>
    data.readUInt32LE(4 * HEADER[key]);
  // The main characters have their own files, and here they have only the animations.
  if (!textures.length || !header('faces')) return null;

  const vertices = range(header('vertices'), (i) => {
    const at = header('verticesAt') + VERTEX_SIZE * i;
    const position = [0, 2, 4].map((o) => data.readInt16LE(at + o) / UNITS);
    return { position: position as Vector, bone: 0 };
  });
  for (const i of range(header('groups'), Number)) {
    const at = header('groupsAt') + GROUP_SIZE * i;
    const [first, count, bone] = [0, 2, 4].map((o) =>
      data.readUInt16LE(at + o),
    );
    for (const vertex of vertices.slice(first, first + count))
      vertex.bone = bone - 1;
  }

  const triangles = range(header('faces'), Number).flatMap((i): Triangle[] => {
    const at = header('facesAt') + FACE_SIZE * i;
    const corner = (index: number) => ({
      vertex: data.readUInt16LE(at + FACE_VERTICES + 2 * index),
      u: data[at + FACE_TEXTURE + 2 * index],
      v: data[at + FACE_TEXTURE + 2 * index + 1],
    });
    const face = (a: number, b: number, c: number): Triangle => ({
      corners: [corner(a), corner(b), corner(c)],
      texture: 0,
      isSeeThrough: false,
    });
    return data.readUInt32LE(at) === FOUR_CORNERS
      ? [face(0, 2, 1), face(1, 2, 3)]
      : [face(0, 2, 1)];
  });

  // The first position of the first animation is the one of a character that stands.
  const angles = header('animationsAt') + 2 + 4 + 6;
  const pose: Pose[] = [];
  const lengths: number[] = [];
  for (const i of range(header('bones'), Number)) {
    const at = header('bonesAt') + BONE_SIZE * i;
    const parent = data.readUInt16LE(at) - 1;
    lengths.push(data.readInt16LE(at + 8) / UNITS);
    const local = rotationOf(anglesAt(data, angles + 4 * i));
    const { translation, rotation } =
      parent === NO_PARENT
        ? { translation: [0, 0, 0], rotation: TO_CAMERA }
        : pose[parent];
    const length = parent === NO_PARENT ? 0 : lengths[parent];
    pose.push({
      translation: translation.map(
        (value, axis) => value + rotation[axis][2] * length,
      ) as Vector,
      rotation: multiply(rotation, local),
      scale: [1, 1, 1],
    });
  }
  return { vertices, triangles, textures, frames: [pose] };
}
