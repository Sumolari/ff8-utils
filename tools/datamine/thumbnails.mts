// Draw the 3D models with the viewer of the site: one image with the enemies, one with the Guardian Forces, and one each
// with the heads of the characters that give items and of the card players.
// Usage: node thumbnails.mts
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { extname, join } from 'node:path';
import { type Browser, chromium, type Page } from '@playwright/test';
import siteGfs from '../../src/data/guardian-forces.json' with { type: 'json' };
import { PLAYER_MODELS } from './site-cards.mts';
import { GIVER_MODELS } from './site-items.mts';

const ROOT = join(import.meta.dirname, '../..');
const OUTPUT = join(ROOT, 'public/models');
const COLUMNS = 12;
/** Two times the largest size in the site, for the screens with a high density. */
const CELL = 80;
const DRAWN = 320;
/** The head is only a small part of a model. */
const DRAWN_WITH_HEAD = 960;
const QUALITY = 0.85;
/** The small pictures need more light than the 3D models. */
const BRIGHTNESS = 1.4;

const ENEMIES: Record<string, { hasModel: boolean }> = JSON.parse(
  readFileSync(join(ROOT, 'src/data/enemies.json'), 'utf8'),
);
/** The largest part of a person that shows only the head, as a part of the height. */
const HEAD = 0.21;
/** Odine has a wide collar, and the girl is on her knees. */
const HEADS: Record<string, number> = { p008: 0.36, p075: 0.42 };
/** The picture shows the complete body of the animals. */
const ANIMALS = ['p003', 'p018', 'p115'];
const pageOf = (size: number) => `<!doctype html>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<div style="width:${size}px;height:${size}px"><canvas></canvas></div>`;

const answer = (path: string, size: number) => {
  if (path === '/') return { contentType: 'text/html', body: pageOf(size) };
  if (path === '/viewer.js')
    return {
      contentType: 'text/javascript',
      body: stripTypeScriptTypes(
        readFileSync(join(ROOT, 'src/components/model-viewer.ts'), 'utf8'),
      ),
    };
  if (path.startsWith('/characters/'))
    return {
      contentType: 'model/gltf-binary',
      body: readFileSync(join(import.meta.dirname, 'output', path)),
    };
  const isScript = extname(path) === '.js';
  return {
    contentType: isScript ? 'text/javascript' : 'model/gltf-binary',
    body: readFileSync(join(ROOT, isScript ? path : `public${path}`)),
  };
};

interface Thumbnail {
  url: string;
  /** Without it, the thumbnail shows all the model. */
  head?: number;
}

const drawSheet = (page: Page, thumbnails: (Thumbnail | null)[]) =>
  page.evaluate(
    async ({ thumbnails, columns, cell, quality, brightness }) => {
      const canvas = document.querySelector('canvas') as HTMLCanvasElement;
      const sheet = document.createElement('canvas');
      sheet.width = columns * cell;
      sheet.height = Math.ceil(thumbnails.length / columns) * cell;
      const context = sheet.getContext('2d') as CanvasRenderingContext2D;
      context.imageSmoothingQuality = 'high';
      context.filter = `brightness(${brightness})`;
      const copy = document.createElement('canvas');
      const { createModelViewer } = await import('/viewer.js' as string);
      const viewer = createModelViewer(canvas, false);
      viewer.setPlaying(false);
      const nextFrame = () => new Promise(requestAnimationFrame);
      await nextFrame();
      await nextFrame();

      /** The square with the highest part of the model. */
      const headOf = (part: number) => {
        const { width, height } = canvas;
        Object.assign(copy, { width, height });
        const image = copy.getContext('2d') as CanvasRenderingContext2D;
        image.drawImage(canvas, 0, 0);
        const { data } = image.getImageData(0, 0, width, height);
        const filled: number[][] = [];
        for (let y = 0; y < height; y++) {
          const row: number[][] = [];
          for (let x = 0; x < width; x++)
            if (data[(y * width + x) * 4 + 3] > 128) row.push([x, y]);
          // One of the characters has a fishing rod above the head.
          if (filled.length || row.length > width * 0.02) filled.push(...row);
        }
        const top = filled[0][1];
        const size = (filled[filled.length - 1][1] - top) * part;
        const columnsOfHead = filled
          .filter(([, y]) => y < top + size * 0.7)
          .map(([x]) => x);
        const center =
          (Math.min(...columnsOfHead) + Math.max(...columnsOfHead)) / 2;
        return [center - size / 2, top - size * 0.05, size, size];
      };

      for (const [index, thumbnail] of thumbnails.entries()) {
        if (!thumbnail) continue;
        await viewer.show(thumbnail.url);
        // The viewer draws first in this frame, and the browser clears its canvas after the frame.
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            const left = (index % columns) * cell;
            const top = Math.floor(index / columns) * cell;
            const [x, y, width, height] = thumbnail.head
              ? headOf(thumbnail.head)
              : [0, 0, canvas.width, canvas.height];
            context.drawImage(
              canvas,
              x,
              y,
              width,
              height,
              left,
              top,
              cell,
              cell,
            );
            resolve();
          });
        });
      }
      return sheet.toDataURL('image/webp', quality);
    },
    {
      thumbnails,
      columns: COLUMNS,
      cell: CELL,
      quality: QUALITY,
      brightness: BRIGHTNESS,
    },
  );

async function writeSheet(
  browser: Browser,
  name: string,
  size: number,
  thumbnails: (Thumbnail | null)[],
) {
  const page = await browser.newPage();
  await page.route('**/*', (route) =>
    route.fulfill(answer(new URL(route.request().url()).pathname, size)),
  );
  await page.goto('http://thumbnails.localhost/');
  const image = await drawSheet(page, thumbnails);
  writeFileSync(join(OUTPUT, name), Buffer.from(image.split(',')[1], 'base64'));
  await page.close();
}

const headsOf = (models: string[]) =>
  models.map((name) => ({
    url: `/characters/${name}.glb`,
    ...(!ANIMALS.includes(name) && { head: HEADS[name] ?? HEAD }),
  }));

const browser = await chromium.launch();
try {
  await writeSheet(
    browser,
    'thumbnails.webp',
    DRAWN,
    Object.entries(ENEMIES).map(([name, { hasModel }]) =>
      hasModel ? { url: `/models/enemies/${name}.glb` } : null,
    ),
  );
  await writeSheet(
    browser,
    'guardian-forces.webp',
    DRAWN,
    siteGfs.guardianForces.map(({ models }) => ({
      url: `/models/${models[0]}.glb`,
    })),
  );
  for (const [name, models] of [
    ['characters.webp', GIVER_MODELS],
    ['players.webp', PLAYER_MODELS],
  ] as const)
    await writeSheet(browser, name, DRAWN_WITH_HEAD, headsOf(models));
} finally {
  await browser.close();
}
