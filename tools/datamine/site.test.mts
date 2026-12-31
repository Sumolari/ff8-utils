import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { avifOf, versionsOf } from '../../src/logic/image-versions.ts';
import { applyPatch } from '../../src/logic/patch.ts';
import { MATS } from './card-board.mts';
import { FRAME_GROUPS, FRAME_SIZE } from './card-frames.mts';
import {
  CHARACTER_FOLDER,
  editionModels,
  GF_FOLDER,
  MODEL_FOLDER,
  PORTRAIT_FOLDER,
  siteCharacters,
  siteEditions,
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
interface Scene {
  size: [number, number];
}
const FILES = siteFiles();
const EDITIONS = Object.values(siteEditions());
const ROOT = resolve(import.meta.dirname, '../..');

it('the files of the site are up to date', { timeout: SLOW }, () => {
  for (const [path, content] of Object.entries(FILES)) {
    const file = resolve(import.meta.dirname, '../..', path);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(
      JSON.parse(JSON.stringify(content)),
    );
  }
});

it('the differences of each language are up to date', () => {
  for (const edition of EDITIONS) {
    const file = `src/data/editions/${edition.language}.json`;
    expect(JSON.parse(readFileSync(resolve(ROOT, file), 'utf8'))).toEqual(
      JSON.parse(JSON.stringify(edition)),
    );
  }
});

it('the 3D models of each language are up to date', () => {
  const files = Object.entries(editionModels());
  const folders = EDITIONS.map(({ language }) => `public/models/${language}`);
  const found = folders
    .filter((folder) => existsSync(resolve(ROOT, folder)))
    .flatMap((folder) =>
      readdirSync(resolve(ROOT, folder), {
        recursive: true,
        encoding: 'utf8',
      }).map((name) => `${folder}/${name}`),
    )
    .filter((name) => name.endsWith('.glb'));
  expect(found.sort()).toEqual(files.map(([path]) => path).sort());
  for (const [path, source] of files)
    expect(
      readFileSync(resolve(ROOT, path)).equals(readFileSync(source)),
      path,
    ).toBe(true);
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
  const own = EDITIONS.flatMap(({ language, models }) =>
    models.map((name) => [language, name.split('/')[0]]),
  );
  for (const [language, folder] of own) {
    const name = folder === 'enemies' ? 'thumbnails' : 'players';
    for (const suffix of ['-1x', '-2x', ''])
      expect(sizeOf(`public/models/${language}/${name}${suffix}.webp`)).toEqual(
        sizeOf(`public/models/${name}${suffix}.webp`),
      );
  }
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
  const scenes = FILES['src/data/scenes.json'] as Record<string, Scene>;
  const versions = [
    versionsOf('world-map', [2048, 1536]),
    ...Object.entries(PICTURES).map(([name, { width, height }]) =>
      versionsOf(name, [width, height]),
    ),
    ...EDITIONS.flatMap(({ language, data, pictures }) => {
      const own = structuredClone(scenes);
      applyPatch(own, data.scenes ?? {});
      const added = Object.keys(own).filter((name) => !(name in scenes));
      expect(pictures).toEqual(expect.arrayContaining(added));
      return pictures
        .filter((name) => name in own)
        .map((name) =>
          versionsOf(name, own[name].size).map((version) => ({
            ...version,
            path: `${language}/${version.path}`,
          })),
        );
    }),
  ].flat();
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
    // The Japanese game has a different color of blood.
    'ja/cards.webp',
    'ja/cards/6.avif',
    'ja/cards/6.webp',
    'ja/weapons-1x.webp',
    'ja/weapons.webp',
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
