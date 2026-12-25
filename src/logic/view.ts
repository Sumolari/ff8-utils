import type { Position } from './draw-points';

/** The part of an image that a frame shows. */
export interface View {
  /** The point of the image in the middle of the frame. */
  x: number;
  y: number;
  /** The pixels of the screen for each pixel of the image, in the middle of the frame. */
  scale: number;
}
export interface Limits {
  image: Position;
  frame: Position;
  largest: number;
  /** How much of its volume a map with a 3D model has now, from 0 to 1. */
  depth?: number;
}

/**
 * The camera of a map. Near the ground it tilts to the north. Without tilt it has no perspective, so
 * the 3D model is the same as the flat image.
 */
export interface Lens {
  sin: number;
  cos: number;
  /** The perspective: 1 divided by the distance to the camera, in pixels of the image. */
  near: number;
}

const TILT_START = 1.2;
const TILT_END = 3.2;
const LARGEST_TILT = (52 * Math.PI) / 180;
/** The distance to the camera, in heights of the frame. */
const FOCAL_LENGTH = 1.6;

export const isTilted = (scale: number) => scale > TILT_START;

export const lensOf = (
  scale: number,
  { frame, depth = 0 }: Pick<Limits, 'frame' | 'depth'>,
): Lens => {
  const part = between((scale - TILT_START) / (TILT_END - TILT_START), 0, 1);
  const strength = part * part * (3 - 2 * part) * depth;
  const angle = strength * LARGEST_TILT;
  return {
    sin: Math.sin(angle),
    cos: Math.cos(angle),
    near: frame[1] ? (strength * scale) / (FOCAL_LENGTH * frame[1]) : 0,
  };
};

/** The scale at which the frame shows all the image. */
export const fitScale = ({ image, frame }: Pick<Limits, 'image' | 'frame'>) =>
  Math.min(frame[0] / image[0], frame[1] / image[1]);

const between = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

/** The image covers the frame, or it is in the middle of a frame that is larger. */
export const limited = (view: View, limits: Limits): View => {
  const { image, frame, largest } = limits;
  const smallest = fitScale(limits);
  const scale = between(view.scale, smallest, Math.max(smallest, largest));
  const inside = (value: number, axis: 0 | 1) => {
    const half = frame[axis] / scale / 2;
    return half * 2 >= image[axis]
      ? image[axis] / 2
      : between(value, half, image[axis] - half);
  };
  return { x: inside(view.x, 0), y: inside(view.y, 1), scale };
};

const FLAT: Lens = { sin: 0, cos: 1, near: 0 };

/** The point at a height that is at a distance in pixels from the middle of the frame. */
export const pointAt = (
  { x, y, scale }: View,
  [right, down]: Position,
  { sin, cos, near }: Lens = FLAT,
  height = 0,
): Position => {
  const south =
    (down * (1 - height * cos * near) + scale * height * sin) /
    (scale * cos + down * sin * near);
  const size = 1 - (south * sin + height * cos) * near;
  return [x + (right * size) / scale, y + south];
};

/** The distance in pixels from the middle of the frame to a point. */
export const pixelOf = (
  { x, y, scale }: View,
  point: Position,
  { sin, cos, near }: Lens = FLAT,
  height = 0,
): Position => {
  const south = point[1] - y;
  const size = 1 - (south * sin + height * cos) * near;
  return [
    ((point[0] - x) * scale) / size,
    ((south * cos - height * sin) * scale) / size,
  ];
};

const HIGHEST = 18;
const HEIGHT_STEP = 0.5;

/** The point of the ground below the pointer. A mountain hides the ground behind it. */
export const groundAt = (
  view: View,
  pointer: Position,
  lens: Lens,
  heightAt: (point: Position) => number,
): Position => {
  if (lens.sin)
    for (let height = HIGHEST; height > 0; height -= HEIGHT_STEP) {
      const point = pointAt(view, pointer, lens, height);
      if (heightAt(point) >= height) return point;
    }
  return pointAt(view, pointer, lens);
};

/** The point of the image below the pointer does not move. */
export const zoomed = (
  view: View,
  factor: number,
  pointer: Position,
  limits: Limits,
): View => {
  const { scale } = limited({ ...view, scale: view.scale * factor }, limits);
  const [x, y] = pointAt(view, pointer, lensOf(view.scale, limits));
  const middle = { x: 0, y: 0, scale };
  const [right, down] = pointAt(middle, pointer, lensOf(scale, limits));
  return limited({ x: x - right, y: y - down, scale }, limits);
};

/** The view with all the points, and a margin in pixels around them. */
export const viewOf = (
  points: Position[],
  limits: Limits,
  margin: number,
): View => {
  const middle = (axis: 0 | 1) => {
    const values = points.map((point) => point[axis]);
    const low = Math.min(...values);
    const high = Math.max(...values);
    return { center: (low + high) / 2, length: high - low };
  };
  const [x, y] = [middle(0), middle(1)];
  const scaleOf = (length: number, axis: 0 | 1) =>
    length ? (limits.frame[axis] - 2 * margin) / length : Infinity;
  const scale = Math.min(scaleOf(x.length, 0), scaleOf(y.length, 1));
  return limited({ x: x.center, y: y.center, scale }, limits);
};
