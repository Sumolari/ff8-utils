import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import markHeights from '../../src/data/heights.json' with { type: 'json' };
import names from './output/names/es.json' with { type: 'json' };
import scenes from './output/scenes.json' with { type: 'json' };
import {
  DRAW_POINTS,
  drawPointPeriods,
  mapEntrances,
  ZONES,
  zoneOfPoint,
} from './places.mts';
import { markedPlaces } from './terrain.mts';

const zone = (id: number) => {
  const found = ZONES.find((entry) => entry.id === id);
  if (!found) throw new Error(`No zone ${id}`);
  return found;
};
const point = (id: number) => {
  const found = DRAW_POINTS.find((entry) => entry.id === id);
  if (!found) throw new Error(`No draw point ${id}`);
  return found;
};

describe('the zones', () => {
  it('have different names', () => {
    const found = ZONES.map(({ id }) => names.places[id].trim());
    expect(new Set(found).size).toBe(ZONES.length);
  });

  it.each([
    ['Balamb plains', 1, [[0]]],
    [
      'town square of Dollet',
      93,
      [
        [65, 140],
        [315, 3860],
      ],
    ],
    ['prison', 135, [[421, 454]]],
    ['castle', 229, [[4050]]],
  ])('of the %s have parts of the story', (_, id, periods) => {
    expect(zone(id).periods).toEqual(periods);
  });

  it('are only the zones that the game uses', () => {
    const ids = ZONES.map(({ id }) => id);
    expect(ids).toHaveLength(230);
    expect(ids).not.toContain(108);
    expect(ids).not.toContain(144);
    expect(ZONES.every(({ periods }) => periods.length)).toBe(true);
  });

  it('have periods in order, each with its end after its start', () => {
    for (const { periods } of ZONES) {
      const values = periods.flat().filter((story) => story !== undefined);
      expect(values).toEqual(values.toSorted((a, b) => a - b));
      expect(new Set(values).size).toBe(values.length);
    }
  });
});

describe('the draw points', () => {
  it('are in a zone, during a part of the story', () => {
    for (const entry of DRAW_POINTS) {
      expect(zoneOfPoint(entry)).toBeTypeOf('number');
      expect(drawPointPeriods(entry).length).toBeGreaterThan(0);
    }
  });

  it.each([
    ['transmission tower', 11, [[111, 140]]],
    [
      'street of Dollet',
      10,
      [
        [125, 140],
        [315, 3860],
      ],
    ],
    ['missile base', 31, [[457, 498]]],
    ['excavation in the dream', 71, [[290, 315]]],
    ['excavation in the Lunatic Pandora', 60, [[3800]]],
  ])('of the %s follow the story of their zone', (_, id, periods) => {
    expect(drawPointPeriods(point(id))).toEqual(periods);
  });

  it('of the fields have a position on their picture', () => {
    const marks = new Map(
      Object.values(scenes).flatMap(({ points }) =>
        points.map(({ drawPoint, mark }) => [drawPoint, mark] as const),
      ),
    );
    for (const { id, fields } of DRAW_POINTS)
      if (fields.length) expect(marks.get(id), String(id)).toBeTruthy();
  });
});

it('the entrances of the map open before they close', () => {
  for (const { period } of mapEntrances())
    expect(period[0]).toBeLessThan(period[1] ?? Infinity);
});

describe('the 3D model of the world', () => {
  const read = (name: string) =>
    gunzipSync(
      readFileSync(
        join(import.meta.dirname, `../../public/terrain/${name}.bin`),
      ),
    );

  it('has all its parts', () => {
    let triangles = 0;
    for (let part = 0; part < 48; part++) {
      const data = read(String(part));
      const corners = data.readInt32LE(0);
      expect(data.length).toBe(4 + 10 * corners);
      triangles += corners / 3;
    }
    expect(triangles).toBe(186734);
    expect(read('indexes')).toHaveLength(256 * 1344);
    expect(read('palettes')).toHaveLength(285 * 16 * 4);
    expect(read('heights')).toHaveLength(256 * 192);
  });

  it('has only materials with a palette, and the coast', () => {
    const coast = 300;
    const found = new Set<number>();
    for (let part = 0; part < 48; part++) {
      const data = read(String(part));
      const corners = data.readInt32LE(0);
      for (let i = 0; i < corners; i++)
        found.add(data.readUInt16LE(4 + 6 * corners + 2 * i));
    }
    // The beaches start at 256 and the roads at 272.
    expect(found).toContain(coast);
    expect([...found].filter((id) => id >= 285)).toEqual([coast]);
    expect([...found].filter((id) => id >= 272 && id < 285)).toHaveLength(12);
  });

  it('has different colors for the two pictures of a texture', () => {
    const palettes = read('palettes');
    const palettesPerPicture = 16;
    const size = palettesPerPicture * 16 * 4;
    const picture = (i: number) => palettes.subarray(i * size, (i + 1) * size);
    for (let i = 0; i < 16; i += 2)
      expect(picture(i).equals(picture(i + 1))).toBe(false);
    // The square between the grass and the red ground of Galbadia has a red color.
    const border = 223;
    const [red, green] = palettes.subarray((border * 16 + 4) * 4);
    expect(red).toBeGreaterThan(green);
  });

  it('has the heights of the marks', () => {
    const heights = read('heights');
    const places = new Set(markedPlaces().map(String));
    for (const [place, height] of Object.entries(markHeights)) {
      expect(places).toContain(place);
      const [x, y] = place.split(',').map((value) => Math.floor(+value / 8));
      expect(heights[y * 256 + x] / 12).toBeCloseTo(height as number, 0);
    }
  });
});
