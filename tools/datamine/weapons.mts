// Draw a picture of each weapon. The game has no pictures of them, only the 3D models of the battles.
import { indexedPixels, pngImage } from './images.mts';
import {
  type Matrix,
  range,
  readBones,
  readFrames,
  readGeometry,
  type Triangle,
  type Vector,
} from './models.mts';

/** The first and the last battle file of the weapons, in the order of the shops. */
const WEAPON_FILES = [
  [313, 319],
  [323, 326],
  [328, 331],
  [333, 336],
  [338, 342],
  [345, 348],
];
/** The files of the gloves have only a texture. Their shape is a part of the body. */
const GLOVE_FILES = [323, 326];
const BODY_WITH_GLOVES = 321;
const GLOVE_BONE = 1;

const PAGE = 128;
/** The texture of the weapon is in the last lines of the page. */
const TEXTURE_TOP = 96;
const TEXTURE_LINE = 224;
const TEXTURE_HEIGHT = PAGE - TEXTURE_TOP;

export const WEAPON_CELL = 96;
export const WEAPON_COLUMNS = 7;
const SAMPLES = 4;
const FILLED = 0.94;
/** The small pictures need more light than the 3D models. */
const BRIGHTNESS = 1.35;

const AXES = [0, 1, 2] as const;
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const combined = (a: Vector, x: number, b: Vector, y: number) =>
  AXES.map((axis) => a[axis] * x + b[axis] * y) as Vector;
const normalized = (a: Vector) =>
  combined(a, 1 / (Math.hypot(...a) || 1), a, 0);

const sectionsOf = (file: Buffer) =>
  range(file.readUInt32LE(0), (i) =>
    file.subarray(file.readUInt32LE(4 + 4 * i), file.readUInt32LE(8 + 4 * i)),
  );

function textureOf(file: Buffer): Buffer {
  for (let at = 0; at + 24 < file.length; at += 4) {
    const isTexture =
      file.readUInt32LE(at) === 16 &&
      file.readUInt32LE(at + 4) === 9 &&
      file.readUInt16LE(at + 14) === TEXTURE_LINE;
    if (!isTexture) continue;
    const pixels = at + 8 + file.readUInt32LE(at + 8) + 12;
    return indexedPixels(
      file.subarray(at + 20, at + 532),
      file.subarray(pixels, pixels + PAGE * TEXTURE_HEIGHT),
    );
  }
  throw new Error('The weapon has no texture');
}

const ITERATIONS = 300;
/** Return the direction in which the points are most distant, and optionally at a right angle to a different one. */
function longestAxis(spread: Matrix, other?: Vector): Vector {
  let axis: Vector = [0.31, 0.77, 0.55];
  for (let i = 0; i < ITERATIONS; i++) {
    if (other) axis = combined(axis, 1, other, -dot(axis, other));
    axis = normalized(spread.map((row) => dot(row, axis)) as Vector);
  }
  return axis;
}

function weaponShape(file: Buffer, isGlove: boolean) {
  const [skeleton, geometry, animation] = sectionsOf(file);
  const bones = readBones(skeleton);
  const { vertices, triangles } = readGeometry(geometry);
  const [pose] = readFrames(animation, 0, bones);
  const own = triangles.filter(
    ({ texture, corners }) =>
      texture === 0 &&
      corners.every(
        ({ vertex, v }) =>
          v % PAGE >= TEXTURE_TOP &&
          (!isGlove || vertices[vertex].bone === GLOVE_BONE),
      ),
  );
  const positions = vertices.map(({ position, bone }) => {
    const { translation, rotation, scale } = pose[bone];
    const local = AXES.map((axis) => position[axis] * scale[axis]) as Vector;
    return AXES.map(
      (axis) => dot(rotation[axis], local) + translation[axis],
    ) as Vector;
  });
  return { triangles: own, positions, root: pose[0].translation };
}

/** The weapon goes from the bottom left corner to the top right one. */
function directions(points: Vector[], root: Vector, isGlove: boolean) {
  const center = AXES.map(
    (axis) =>
      points.reduce((sum, point) => sum + point[axis], 0) / points.length,
  );
  const spread = AXES.map((a) =>
    AXES.map((b) =>
      points.reduce(
        (sum, point) => sum + (point[a] - center[a]) * (point[b] - center[b]),
        0,
      ),
    ),
  ) as Matrix;
  const axis = longestAxis(spread);
  const wide = longestAxis(spread, axis);
  const along = points.map((point) => dot(point, axis));
  const hand = dot(root, axis);
  const isInverted = hand - Math.min(...along) > Math.max(...along) - hand;
  const long = isInverted ? combined(axis, -1, axis, 0) : axis;
  const angle = isGlove ? 0 : Math.PI / 4;
  return {
    right: combined(long, Math.cos(angle), wide, Math.sin(angle)),
    up: combined(long, Math.sin(angle), wide, -Math.cos(angle)),
    deep: cross(long, wide),
  };
}

interface Drawn {
  position: Vector;
  u: number;
  v: number;
}

/** Calls `paint` for each point of a triangle, with the values of its corners at that point. */
function fill(
  [a, b, c]: Drawn[],
  size: number,
  paint: (x: number, y: number, depth: number, u: number, v: number) => void,
) {
  const [[ax, ay], [bx, by], [cx, cy]] = [a, b, c].map((p) => p.position);
  const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  if (Math.abs(area) < 1e-6) return;
  const limits = (values: number[]) => [
    Math.max(0, Math.floor(Math.min(...values))),
    Math.min(size - 1, Math.floor(Math.max(...values))),
  ];
  const [left, right] = limits([ax, bx, cx]);
  const [top, bottom] = limits([ay, by, cy]);
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const [px, py] = [x + 0.5 - ax, y + 0.5 - ay];
      const second = (px * (cy - ay) - (cx - ax) * py) / area;
      const third = ((bx - ax) * py - px * (by - ay)) / area;
      const first = 1 - second - third;
      if (first < 0 || second < 0 || third < 0) continue;
      const at = (value: (corner: Drawn) => number) =>
        value(a) * first + value(b) * second + value(c) * third;
      paint(
        x,
        y,
        at(({ position }) => position[2]),
        at(({ u }) => u),
        at(({ v }) => v),
      );
    }
  }
}

function drawWeapon(file: Buffer, body: Buffer | null): Buffer {
  const texture = textureOf(file);
  const { triangles, positions, root } = weaponShape(
    body ?? file,
    body !== null,
  );
  const cornersOf = ({ corners }: Triangle) =>
    corners.map(({ vertex }) => positions[vertex]);
  const used = triangles.flatMap(cornersOf);
  const { right, up, deep } = directions(used, root, body !== null);
  const limits = (axis: Vector) => {
    const values = used.map((point) => dot(point, axis));
    return [Math.min(...values), Math.max(...values)];
  };
  const [left, farRight] = limits(right);
  const [bottom, top] = limits(up);
  const size = WEAPON_CELL * SAMPLES;
  const scale = (size * FILLED) / Math.max(farRight - left, top - bottom);
  const color = new Float32Array(size * size * 4);
  const depths = new Float32Array(size * size).fill(-Infinity);
  for (const triangle of triangles) {
    const corners = triangle.corners.map(({ vertex, u, v }): Drawn => {
      const point = positions[vertex];
      return {
        position: [
          size / 2 + (dot(point, right) - (left + farRight) / 2) * scale,
          size / 2 - (dot(point, up) - (bottom + top) / 2) * scale,
          dot(point, deep),
        ],
        u: u % PAGE,
        v: (v % PAGE) - TEXTURE_TOP,
      };
    });
    fill(corners, size, (x, y, depth, u, v) => {
      const row = Math.min(TEXTURE_HEIGHT - 1, Math.floor(v));
      const source = (row * PAGE + Math.min(PAGE - 1, Math.floor(u))) * 4;
      const at = y * size + x;
      if (!texture[source + 3] || depth <= depths[at]) return;
      depths[at] = depth;
      for (const channel of AXES)
        color[4 * at + channel] = Math.min(
          255,
          texture[source + channel] * BRIGHTNESS,
        );
      color[4 * at + 3] = 255;
    });
  }
  return reduced(color, size);
}

/** Each pixel is the average of several points, thus the edges are smooth. */
function reduced(color: Float32Array, size: number): Buffer {
  const out = Buffer.alloc(WEAPON_CELL * WEAPON_CELL * 4);
  for (let y = 0; y < WEAPON_CELL; y++) {
    for (let x = 0; x < WEAPON_CELL; x++) {
      const sum = [0, 0, 0, 0];
      for (let i = 0; i < SAMPLES * SAMPLES; i++) {
        const row = y * SAMPLES + Math.floor(i / SAMPLES);
        const at = (row * size + x * SAMPLES + (i % SAMPLES)) * 4;
        for (const channel of sum.keys()) sum[channel] += color[at + channel];
      }
      const points = sum[3] / 255 || 1;
      const alpha = sum[3] / (SAMPLES * SAMPLES);
      out.set(
        [...sum.slice(0, 3).map((value) => value / points), alpha],
        (y * WEAPON_CELL + x) * 4,
      );
    }
  }
  return out;
}

/** Return one image with all the weapons, in rows. */
export function weaponPictures(read: (file: number) => Buffer): Buffer {
  const files = WEAPON_FILES.flatMap(([first, last]) =>
    range(last - first + 1, (i) => first + i),
  );
  const width = WEAPON_COLUMNS * WEAPON_CELL;
  const rows = Math.ceil(files.length / WEAPON_COLUMNS);
  const out = Buffer.alloc(width * rows * WEAPON_CELL * 4);
  for (const [index, file] of files.entries()) {
    const isGlove = file >= GLOVE_FILES[0] && file <= GLOVE_FILES[1];
    const pixels = drawWeapon(
      read(file),
      isGlove ? read(BODY_WITH_GLOVES) : null,
    );
    const left = (index % WEAPON_COLUMNS) * WEAPON_CELL;
    const top = Math.floor(index / WEAPON_COLUMNS) * WEAPON_CELL;
    for (let y = 0; y < WEAPON_CELL; y++)
      pixels.copy(
        out,
        ((top + y) * width + left) * 4,
        y * WEAPON_CELL * 4,
        (y + 1) * WEAPON_CELL * 4,
      );
  }
  return pngImage(width, out);
}
