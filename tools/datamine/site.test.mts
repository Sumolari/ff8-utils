import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { avifOf, versionsOf } from '../../src/logic/image-versions.ts';
import { MATS } from './card-board.mts';
import { FRAME_GROUPS, FRAME_SIZE } from './card-frames.mts';
import {
  CHARACTER_FOLDER,
  GF_FOLDER,
  MODEL_FOLDER,
  PORTRAIT_FOLDER,
  siteCharacters,
  siteFiles,
  siteModels,
  sitePortraits,
  siteSummons,
} from './site.mts';
import { PLAYER_MODELS } from './site-cards.mts';
import { GF_IDS } from './site-guardian-forces.mts';
import { GIVER_MODELS } from './site-items.mts';
import {
  PICTURE_FOLDER,
  PICTURES,
  ZONE_COLUMNS,
  ZONE_THUMBNAIL,
  zoneThumbnails,
} from './site-places.mts';

const SLOW = 20_000;
const FILES = siteFiles();

it('the files of the site are up to date', { timeout: SLOW }, () => {
  for (const [path, content] of Object.entries(FILES)) {
    const file = resolve(import.meta.dirname, '../..', path);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(
      JSON.parse(JSON.stringify(content)),
    );
  }
});

it.each([
  ['3D models', MODEL_FOLDER, siteModels()],
  ['3D models of characters', CHARACTER_FOLDER, siteCharacters()],
  ['3D models of Guardian Forces', GF_FOLDER, siteSummons()],
  ['portraits', PORTRAIT_FOLDER, sitePortraits()],
])('the %s of the site are up to date', (_, folder, files) => {
  const root = resolve(import.meta.dirname, '../..');
  expect(
    readdirSync(resolve(root, folder)).map((name) => `${folder}/${name}`),
  ).toEqual(Object.keys(files).sort());
  for (const [path, source] of Object.entries(files))
    expect(readFileSync(resolve(root, path)).equals(readFileSync(source))).toBe(
      true,
    );
});

const sizeOf = (path: string) => {
  const image = readFileSync(resolve(import.meta.dirname, '../..', path));
  expect(image.toString('latin1', 12, 16)).toBe('VP8X');
  return [image.readUIntLE(24, 3) + 1, image.readUIntLE(27, 3) + 1];
};

it('the images of the thumbnails have a cell for each model', () => {
  const enemies = FILES['src/data/enemies.json'];
  const columns = 12;
  const counts = {
    thumbnails: Object.keys(enemies).length,
    characters: GIVER_MODELS.length,
    players: PLAYER_MODELS.length,
    'guardian-forces': GF_IDS.length,
  };
  for (const [name, count] of Object.entries(counts))
    for (const [suffix, cell] of [
      ['-1x', 40],
      ['-2x', 80],
      ['', 120],
    ] as const)
      expect(sizeOf(`public/models/${name}${suffix}.webp`)).toEqual([
        columns * cell,
        Math.ceil(count / columns) * cell,
      ]);
});

it('the images of the cards and of the weapons have all their cells', () => {
  expect(sizeOf(`${PICTURE_FOLDER}/cards.webp`)).toEqual([11 * 64, 10 * 64]);
  for (const [suffix, scale] of [
    ['-1x', 0.5],
    ['', 1],
  ] as const) {
    expect(sizeOf(`${PICTURE_FOLDER}/card-frames${suffix}.webp`)).toEqual([
      FRAME_GROUPS.length * FRAME_SIZE * scale,
      FRAME_SIZE * scale,
    ]);
    expect(sizeOf(`${PICTURE_FOLDER}/weapons${suffix}.webp`)).toEqual([
      7 * 96 * scale,
      4 * 96 * scale,
    ]);
  }
});

it('the mats of the match simulator are up to date', () => {
  const root = resolve(import.meta.dirname, '../..', PICTURE_FOLDER);
  for (const [path, svg] of Object.entries(MATS))
    expect(readFileSync(`${root}/${path}`, 'utf8')).toBe(svg);
});

it('there are all the versions of the map and of each scene of the zones', () => {
  const root = resolve(import.meta.dirname, '../..', PICTURE_FOLDER);
  const versions = [
    ...Object.entries(PICTURES).map(
      ([name, { width, height }]) => [name, [width, height]] as const,
    ),
    ['world-map', [2048, 1536]] as const,
  ].flatMap(([name, size]) => versionsOf(name, size));
  const levels = Array.from({ length: 10 }, (_, i) => `cards/${i + 1}.webp`);
  const avif = [
    ...levels,
    'card-frames-1x.webp',
    'card-frames.webp',
    ...versionsOf('world-map', [2048, 1536]).map(({ path }) => path),
  ].map(avifOf);
  const others = [
    ...levels,
    ...avif,
    'card-back-1x.webp',
    'card-back.webp',
    ...Object.keys(MATS),
    'card-frames-1x.webp',
    'card-frames.webp',
    'card-symbols.webp',
    'cards.webp',
    'weapons-1x.webp',
    'weapons.webp',
    'zones-1x.webp',
    'zones-2x.webp',
    'zones.webp',
  ];
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' });
  expect(files.filter((file) => file.includes('.')).sort()).toEqual(
    [...versions.map(({ path }) => path), ...others].sort(),
  );
  for (const { path, width, height } of versions)
    expect(sizeOf(`${PICTURE_FOLDER}/${path}`), path).toEqual([width, height]);
  for (const path of levels)
    expect(sizeOf(`${PICTURE_FOLDER}/${path}`), path).toEqual([11 * 64, 64]);
});

it('the image of the zones has a cell for each zone', () => {
  const [width, height] = ZONE_THUMBNAIL;
  const rows = Math.ceil(zoneThumbnails().length / ZONE_COLUMNS);
  for (const [suffix, scale] of [
    ['-1x', 0.5],
    ['-2x', 1],
    ['', 1.5],
  ] as const)
    expect(sizeOf(`${PICTURE_FOLDER}/zones${suffix}.webp`)).toEqual([
      width * ZONE_COLUMNS * scale,
      height * rows * scale,
    ]);
});
