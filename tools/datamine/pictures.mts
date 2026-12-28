// Convert the pictures of the disc to small WebP images for the site.
// Usage: node pictures.mts
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { MATS } from './card-board.mts';
import { drawCards, FRAME_GROUPS, FRAME_SIZE } from './card-frames.mts';
import { SYMBOLS_IMAGE } from './card-symbols.mts';
import { CARD_COLUMNS, CARD_SIZE } from './images.mts';
import {
  PICTURE_FOLDER,
  PICTURES,
  THUMBNAIL_HEIGHT,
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

function scaled(
  path: string,
  source: string,
  [width, height]: number[],
  scale: number,
  quality: number,
): Drawing {
  const size = [Math.round(width * scale), Math.round(height * scale)];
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
const DRAWINGS: Drawing[] = [
  scaled(`${WORLD}.webp`, WORLD, [2048, 1536], 1, 0.8),
  scaled(`${WORLD}-small.webp`, WORLD, [2048, 1536], 0.5, 0.8),
  scaled('weapons.webp', 'weapons', WEAPONS, 1, 0.85),
  scaled('card-back.webp', 'card-back', [CARD_SIZE, CARD_SIZE], 4, 0.9),
  // With the quality 1, the image has the exact pixels of the disc.
  scaled('card-symbols.webp', 'card-symbols', SYMBOLS_IMAGE, 1, 1),
  ...Object.entries(PICTURES).flatMap(([name, { width, height }]) => [
    scaled(`${name}.webp`, name, [width, height], 1, 0.75),
    scaled(
      `small/${name}.webp`,
      name,
      [width, height],
      Math.min(1, THUMBNAIL_HEIGHT / height),
      0.7,
    ),
  ]),
  {
    path: 'zones.webp',
    width: cellWidth * ZONE_COLUMNS,
    height: cellHeight * Math.ceil(cells.length / ZONE_COLUMNS),
    quality: 0.8,
    parts: cells.map(({ source, from }, index) => ({
      source,
      from,
      to: [
        (index % ZONE_COLUMNS) * cellWidth,
        Math.floor(index / ZONE_COLUMNS) * cellHeight,
        cellWidth,
        cellHeight,
      ],
    })),
  },
];

const draw = ({ width, height, quality, parts }: Drawing, page: Page) =>
  page.evaluate(
    async ({ width, height, quality, parts }) => {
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
      return canvas.toDataURL('image/webp', quality);
    },
    { width, height, quality, parts },
  );

const CARDS = 'cards.webp';
const FRAMES = 'card-frames.webp';
const save = (path: string, image: string) =>
  writeFileSync(join(OUTPUT, path), Buffer.from(image.split(',')[1], 'base64'));

async function drawAllCards(page: Page) {
  const { cards, frames } = await page.evaluate(drawCards, {
    source: '/cards.png',
    groups: FRAME_GROUPS,
    count: CARD_COUNT,
    columns: CARD_COLUMNS,
    cell: CARD_SIZE,
    size: FRAME_SIZE,
  });
  save(CARDS, cards);
  save(FRAMES, frames);
}

const browser = await chromium.launch();
try {
  mkdirSync(join(OUTPUT, 'small'), { recursive: true });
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
        save(next.path, await draw(next, page));
      }
    }),
  );
  const paths = new Set([CARDS, FRAMES, ...DRAWINGS.map(({ path }) => path)]);
  for (const folder of ['', 'small/'])
    for (const file of readdirSync(join(OUTPUT, folder)))
      if (file.endsWith('.webp') && !paths.has(folder + file))
        rmSync(join(OUTPUT, folder, file));
} finally {
  await browser.close();
}
