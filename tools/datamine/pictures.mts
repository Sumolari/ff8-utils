// Convert the pictures of the disc to small WebP and AVIF images for the site.
// Usage: node pictures.mts
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import sharp, { type AvifOptions } from 'sharp';
import { avifOf, hasAvif, versionsOf } from '../../src/logic/image-versions.ts';
import { MATS } from './card-board.mts';
import { drawCards, FRAME_GROUPS, FRAME_SIZE } from './card-frames.mts';
import { SYMBOLS_IMAGE } from './card-symbols.mts';
import { CARD_COLUMNS, CARD_SIZE } from './images.mts';
import {
  PICTURE_FOLDER,
  PICTURES,
  ZONE_COLUMNS,
  ZONE_THUMBNAIL,
  zoneThumbnails,
} from './site-places.mts';
import { CARD_COUNT, WEAPON_COUNT } from './tables.mts';
import { WEAPON_CELL, WEAPON_COLUMNS } from './weapons.mts';

const ROOT = join(import.meta.dirname, '../..');
const OUTPUT = join(ROOT, PICTURE_FOLDER);
const SOURCE = join(import.meta.dirname, 'output/pictures');
const PAGES = 4;
const HOST = 'http://pictures.localhost';

interface Part {
  source: string;
  /** The part of the source: left, top, width and height. */
  from: number[];
  to: number[];
}
interface Drawing {
  path: string;
  width: number;
  height: number;
  quality: number;
  parts: Part[];
}

const WORLD = 'world-map';
const WORLD_SIZE: [number, number] = [2048, 1536];

function scaled(
  path: string,
  source: string,
  [width, height]: number[],
  size: number[],
  quality: number,
): Drawing {
  return {
    path,
    width: size[0],
    height: size[1],
    quality,
    parts: [
      { source, from: [0, 0, width, height], to: [0, 0, size[0], size[1]] },
    ],
  };
}

const WEAPONS = [
  WEAPON_COLUMNS * WEAPON_CELL,
  Math.ceil(WEAPON_COUNT / WEAPON_COLUMNS) * WEAPON_CELL,
];
const [cellWidth, cellHeight] = ZONE_THUMBNAIL;
const cells = zoneThumbnails();
/** The styles show a zone with a width of 48 pixels: these are the versions for each density. */
const ZONE_SHEETS = [
  { path: 'zones-1x.webp', scale: 0.5, quality: 0.8 },
  { path: 'zones-2x.webp', scale: 1, quality: 0.8 },
  // The pixels of these screens are too small to see the lower quality.
  { path: 'zones.webp', scale: 1.5, quality: 0.6 },
];
const allVersions = (name: string, size: [number, number], quality: number) =>
  versionsOf(name, size).map(({ path, width, height }) =>
    scaled(path, name, size, [width, height], quality),
  );
const DRAWINGS: Drawing[] = [
  ...allVersions(WORLD, WORLD_SIZE, 0.8),
  scaled('weapons.webp', 'weapons', WEAPONS, WEAPONS, 0.85),
  scaled(
    'weapons-1x.webp',
    'weapons',
    WEAPONS,
    WEAPONS.map((side) => side / 2),
    0.85,
  ),
  ...Object.entries({ 'card-back.webp': 4, 'card-back-1x.webp': 2 }).map(
    ([path, scale]) =>
      scaled(
        path,
        'card-back',
        [CARD_SIZE, CARD_SIZE],
        [CARD_SIZE * scale, CARD_SIZE * scale],
        0.9,
      ),
  ),
  // With the quality 1, the image has the exact pixels of the disc.
  scaled('card-symbols.webp', 'card-symbols', SYMBOLS_IMAGE, SYMBOLS_IMAGE, 1),
  ...Object.entries(PICTURES).flatMap(([name, { width, height }]) =>
    allVersions(name, [width, height], 0.75),
  ),
  ...ZONE_SHEETS.map(({ path, scale, quality }) => ({
    path,
    width: cellWidth * ZONE_COLUMNS * scale,
    height: cellHeight * Math.ceil(cells.length / ZONE_COLUMNS) * scale,
    quality,
    parts: cells.map(({ source, from }, index) => ({
      source,
      from,
      to: [
        (index % ZONE_COLUMNS) * cellWidth,
        Math.floor(index / ZONE_COLUMNS) * cellHeight,
        cellWidth,
        cellHeight,
      ].map((side) => side * scale),
    })),
  })),
];

const draw = (
  { width, height, quality, parts }: Drawing,
  page: Page,
  type = 'image/webp',
) =>
  page.evaluate(
    async ({ width, height, quality, parts, type }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      context.imageSmoothingQuality = 'high';
      const images = new Map<string, HTMLImageElement>();
      for (const { source, from, to } of parts) {
        const image = images.get(source) ?? new Image();
        if (!images.has(source)) {
          image.src = `/${source}.png`;
          await image.decode();
          images.set(source, image);
        }
        const [x, y, w, h] = from;
        const [left, top, toWidth, toHeight] = to;
        context.drawImage(image, x, y, w, h, left, top, toWidth, toHeight);
      }
      return canvas.toDataURL(type, quality);
    },
    { width, height, quality, parts, type },
  );

const CARDS = 'cards.webp';
const FRAMES = 'card-frames.webp';
const SMALL_FRAMES = 'card-frames-1x.webp';
const saved = new Set<string>();
const bytesOf = (image: string) => Buffer.from(image.split(',')[1], 'base64');
const save = (path: string, bytes: Buffer) => {
  mkdirSync(dirname(join(OUTPUT, path)), { recursive: true });
  writeFileSync(join(OUTPUT, path), bytes);
  saved.add(path);
};

/** The map has soft colors, so a lower quality of the color is not visible. The cards need the best one. */
const MAP_AVIF: AvifOptions = {
  quality: 60,
  effort: 7,
  chromaSubsampling: '4:2:0',
};
const CARD_AVIF: AvifOptions = { ...MAP_AVIF, chromaSubsampling: '4:4:4' };
const saveAvif = async (path: string, png: Buffer, options: AvifOptions) =>
  save(avifOf(path), await sharp(png).avif(options).toBuffer());

/** A page shows the cards of some levels only, so each level is also a separate image. */
async function saveLevels(cards: Buffer) {
  const width = CARD_COLUMNS * CARD_SIZE;
  for (let row = 0; row < CARD_COUNT / CARD_COLUMNS; row++) {
    const level = await sharp(cards)
      .extract({ left: 0, top: row * CARD_SIZE, width, height: CARD_SIZE })
      .png()
      .toBuffer();
    const path = `cards/${row + 1}.webp`;
    save(path, await sharp(level).webp({ quality: 90 }).toBuffer());
    await saveAvif(path, level, CARD_AVIF);
  }
}

async function drawAllCards(page: Page) {
  const { cards, frames, smallFrames } = await page.evaluate(drawCards, {
    source: '/cards.png',
    groups: FRAME_GROUPS,
    count: CARD_COUNT,
    columns: CARD_COLUMNS,
    cell: CARD_SIZE,
    size: FRAME_SIZE,
  });
  save(CARDS, bytesOf(cards.webp));
  await saveLevels(bytesOf(cards.png));
  for (const [path, { webp, png }] of [
    [FRAMES, frames],
    [SMALL_FRAMES, smallFrames],
  ] as const) {
    save(path, bytesOf(webp));
    await saveAvif(path, bytesOf(png), CARD_AVIF);
  }
}

const browser = await chromium.launch();
try {
  for (const [path, svg] of Object.entries(MATS))
    writeFileSync(join(OUTPUT, path), svg);
  const waiting = [...DRAWINGS];
  await Promise.all(
    Array.from({ length: PAGES }, async (_, index) => {
      const page = await browser.newPage();
      await page.route('**/*', (route) => {
        const { pathname } = new URL(route.request().url());
        return route.fulfill(
          pathname === '/'
            ? { contentType: 'text/html', body: '<!doctype html>' }
            : {
                contentType: 'image/png',
                body: readFileSync(join(SOURCE, pathname)),
              },
        );
      });
      await page.goto(`${HOST}/`);
      if (index === 0) await drawAllCards(page);
      for (let next = waiting.shift(); next; next = waiting.shift()) {
        save(next.path, bytesOf(await draw(next, page)));
        if (hasAvif(basename(next.path, '.webp'))) {
          const png = bytesOf(await draw(next, page, 'image/png'));
          await saveAvif(next.path, png, MAP_AVIF);
        }
      }
    }),
  );
  for (const file of readdirSync(OUTPUT, { recursive: true, encoding: 'utf8' }))
    if (/\.(webp|avif)$/.test(file) && !saved.has(file))
      rmSync(join(OUTPUT, file));
} finally {
  await browser.close();
}
