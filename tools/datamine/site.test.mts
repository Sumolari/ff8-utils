import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import {
  MODEL_FOLDER,
  PORTRAIT_FOLDER,
  siteFiles,
  siteModels,
  sitePortraits,
} from './site.mts';

it('the files of the site are up to date', () => {
  for (const [path, content] of Object.entries(siteFiles())) {
    const file = resolve(import.meta.dirname, '../..', path);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(
      JSON.parse(JSON.stringify(content)),
    );
  }
});

it.each([
  ['3D models', MODEL_FOLDER, siteModels()],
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

it('the image of the thumbnails has a cell for each enemy', () => {
  const root = resolve(import.meta.dirname, '../..');
  const image = readFileSync(resolve(root, 'public/models/thumbnails.webp'));
  const enemies = siteFiles()['src/data/enemies.json'];
  const [columns, cell] = [12, 80];
  const rows = Math.ceil(Object.keys(enemies).length / columns);
  expect(image.toString('latin1', 12, 16)).toBe('VP8X');
  expect(image.readUIntLE(24, 3) + 1).toBe(columns * cell);
  expect(image.readUIntLE(27, 3) + 1).toBe(rows * cell);
});
