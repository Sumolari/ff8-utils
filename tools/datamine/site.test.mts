import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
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
  THUMBNAIL_HEIGHT,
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
  const [columns, cell] = [12, 80];
  const sizeFor = (count: number) => [
    columns * cell,
    Math.ceil(count / columns) * cell,
  ];
  expect(sizeOf('public/models/thumbnails.webp')).toEqual(
    sizeFor(Object.keys(enemies).length),
  );
  expect(sizeOf('public/models/characters.webp')).toEqual(
    sizeFor(GIVER_MODELS.length),
  );
  expect(sizeOf('public/models/players.webp')).toEqual(
    sizeFor(PLAYER_MODELS.length),
  );
  expect(sizeOf('public/models/guardian-forces.webp')).toEqual(
    sizeFor(GF_IDS.length),
  );
});

it('the images of the cards and of the weapons have all their cells', () => {
  expect(sizeOf(`${PICTURE_FOLDER}/cards.webp`)).toEqual([11 * 64, 10 * 64]);
  expect(sizeOf(`${PICTURE_FOLDER}/card-frames.webp`)).toEqual([
    FRAME_GROUPS.length * FRAME_SIZE,
    FRAME_SIZE,
  ]);
  expect(sizeOf(`${PICTURE_FOLDER}/weapons.webp`)).toEqual([7 * 96, 4 * 96]);
});

it('the mats of the match simulator are up to date', () => {
  const root = resolve(import.meta.dirname, '../..', PICTURE_FOLDER);
  for (const [path, svg] of Object.entries(MATS))
    expect(readFileSync(`${root}/${path}`, 'utf8')).toBe(svg);
});

it('there is a picture and a small one for each scene of the zones', () => {
  const root = resolve(import.meta.dirname, '../..', PICTURE_FOLDER);
  const names = Object.keys(PICTURES).map((name) => `${name}.webp`);
  const others = [
    'card-back.webp',
    ...Object.keys(MATS),
    'card-frames.webp',
    'card-symbols.webp',
    'cards.webp',
    'weapons.webp',
    'small',
    'world-map.webp',
    'world-map-small.webp',
    'zones.webp',
  ];
  expect(readdirSync(root).sort()).toEqual([...names, ...others].sort());
  expect(readdirSync(`${root}/small`).sort()).toEqual(names.toSorted());
  for (const [name, { width, height }] of Object.entries(PICTURES)) {
    expect(sizeOf(`${PICTURE_FOLDER}/${name}.webp`)).toEqual([width, height]);
    expect(sizeOf(`${PICTURE_FOLDER}/small/${name}.webp`)[1]).toBe(
      Math.min(height, THUMBNAIL_HEIGHT),
    );
  }
});

it('the image of the zones has a cell for each zone', () => {
  const [width, height] = ZONE_THUMBNAIL;
  const rows = Math.ceil(zoneThumbnails().length / ZONE_COLUMNS);
  expect(sizeOf(`${PICTURE_FOLDER}/zones.webp`)).toEqual([
    width * ZONE_COLUMNS,
    height * rows,
  ]);
});
