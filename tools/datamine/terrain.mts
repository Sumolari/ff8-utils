// Convert the 3D model of the world map to the files that the site loads.
// Usage: node terrain.mts <folder with the discs>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Disc } from './disc.mts';
import { loadWorld } from './world.mts';
import { terrain } from './world-map.mts';

const ROOT = join(import.meta.dirname, '../..');
const OUTPUT = join(ROOT, 'public/terrain');
const TILE = 16;

type Point = [x: number, y: number];
const read = (name: string) =>
  JSON.parse(readFileSync(join(ROOT, 'src/data', `${name}.json`), 'utf8'));

/** The places on the map at which the site puts a mark or a name. */
export function markedPlaces(): Point[] {
  const { regions, entrances } = read('map');
  const routes: Record<string, Point[]> = read('chocobo-routes');
  return [
    ...read('zones').flatMap(({ center }: { center?: Point }) =>
      center ? [center] : [],
    ),
    ...read('points').flatMap(({ tile }: { tile?: Point }) =>
      tile ? [tile.map((value) => (value + 0.5) * TILE) as Point] : [],
    ),
    ...regions.map(({ center }: { center: Point }) => center),
    ...entrances.map(({ x, y }: { x: number; y: number }): Point => [x, y]),
    ...Object.values(routes).flat(),
  ];
}

if (import.meta.main) {
  const disc = new Disc({ folder: process.argv[2], region: 'Spain' }, 1);
  const { chunks, indexes, palettes, heights, heightAt } = terrain(
    disc,
    loadWorld(disc),
  );
  mkdirSync(OUTPUT, { recursive: true });
  const write = (name: string, data: Uint8Array) =>
    writeFileSync(join(OUTPUT, `${name}.bin`), gzipSync(data, { level: 9 }));
  for (const [i, chunk] of chunks.entries()) write(String(i), chunk);
  write('indexes', indexes);
  write('palettes', palettes);
  write('heights', heights);
  const places = markedPlaces().map(([x, y]) => [
    `${x},${y}`,
    Math.round(heightAt(x, y) * 10) / 10,
  ]);
  const high = [...new Map(places as [string, number][])]
    .filter(([, height]) => height > 0)
    .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));
  writeFileSync(
    join(ROOT, 'src/data/heights.json'),
    `${JSON.stringify(Object.fromEntries(high), null, 2)}\n`,
  );
}
