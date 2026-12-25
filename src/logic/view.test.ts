import { describe, expect, it } from 'vitest';
import type { Position } from './draw-points';
import {
  fitScale,
  groundAt,
  lensOf,
  limited,
  pixelOf,
  pointAt,
  viewOf,
  zoomed,
} from './view';

const limits = {
  image: [1000, 500] as Position,
  frame: [500, 500] as Position,
  largest: 3,
};

describe('the view of an image', () => {
  it('shows all the image at the smallest scale', () => {
    expect(fitScale(limits)).toBe(0.5);
    expect(limited({ x: 0, y: 0, scale: 0 }, limits)).toEqual({
      x: 500,
      y: 250,
      scale: 0.5,
    });
  });

  it('does not go out of the image or over the largest scale', () => {
    expect(limited({ x: -50, y: 900, scale: 2 }, limits)).toEqual({
      x: 125,
      y: 375,
      scale: 2,
    });
    expect(limited({ x: 500, y: 250, scale: 9 }, limits).scale).toBe(3);
  });

  it('keeps the point below the pointer', () => {
    const view = { x: 500, y: 250, scale: 1 };
    const pointer: Position = [40, 0];
    const next = zoomed(view, 2, pointer, limits);
    expect(next.scale).toBe(2);
    expect(pointAt(next, pointer)).toEqual(pointAt(view, pointer));
  });

  it('contains all the points', () => {
    const points: Position[] = [
      [300, 100],
      [700, 300],
    ];
    const view = viewOf(points, limits, 50);
    expect(view).toEqual({ x: 500, y: 200 + 50, scale: 1 });
    expect(viewOf([points[0]], limits, 50).scale).toBe(3);
  });
});

describe('the camera of a map with a 3D model', () => {
  const map = {
    image: [2048, 1536] as Position,
    frame: [1200, 800] as Position,
    largest: 7,
    depth: 1,
  };
  const pointer: Position = [220, -150];

  it('is flat when it is far or without a model', () => {
    const flat = { sin: 0, cos: 1, near: 0 };
    expect(lensOf(1, map)).toEqual(flat);
    expect(lensOf(6, { ...map, depth: 0 })).toEqual(flat);
    expect(lensOf(3, map).sin).toBeGreaterThan(lensOf(2, map).sin);
  });

  it.each([0, 6, 15])('finds the point at a height of %i', (height) => {
    const view = { x: 900, y: 700, scale: 4 };
    const lens = lensOf(view.scale, map);
    const pixel = pixelOf(
      view,
      pointAt(view, pointer, lens, height),
      lens,
      height,
    );
    expect(pixel[0]).toBeCloseTo(pointer[0], 6);
    expect(pixel[1]).toBeCloseTo(pointer[1], 6);
  });

  it('keeps the point below the pointer while it tilts', () => {
    const view = { x: 900, y: 700, scale: 1.5 };
    const next = zoomed(view, 2, pointer, map);
    const before = pointAt(view, pointer, lensOf(view.scale, map));
    const after = pointAt(next, pointer, lensOf(next.scale, map));
    expect(after[0]).toBeCloseTo(before[0], 6);
    expect(after[1]).toBeCloseTo(before[1], 6);
  });

  it('finds the mountain in front of the ground', () => {
    const view = { x: 900, y: 700, scale: 4 };
    const lens = lensOf(view.scale, map);
    const flat = groundAt(view, pointer, lens, () => 0);
    expect(flat).toEqual(pointAt(view, pointer, lens));
    const high = groundAt(view, pointer, lens, () => 10);
    expect(high).toEqual(pointAt(view, pointer, lens, 10));
    const plain = groundAt(view, pointer, lens, ([, y]) =>
      y > flat[1] ? 5 : 0,
    );
    expect(plain[1]).toBeGreaterThan(flat[1]);
  });
});
