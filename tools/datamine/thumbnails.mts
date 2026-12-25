// Draw the 3D model of each enemy, with the viewer of the site, in one image for the enemies list.
// Usage: node thumbnails.mts
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { extname, join } from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = join(import.meta.dirname, '../..');
const OUTPUT = join(ROOT, 'public/models/thumbnails.webp');
const COLUMNS = 12;
/** Two times the largest size in the site, for the screens with a high density. */
const CELL = 80;
const DRAWN = 320;
const QUALITY = 0.85;
/** The small pictures need more light than the 3D models. */
const BRIGHTNESS = 1.4;

const ENEMIES: Record<string, { hasModel: boolean }> = JSON.parse(
  readFileSync(join(ROOT, 'src/data/enemies.json'), 'utf8'),
);
const PAGE = `<!doctype html>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<div style="width:${DRAWN}px;height:${DRAWN}px"><canvas></canvas></div>`;

const answer = (path: string) => {
  if (path === '/') return { contentType: 'text/html', body: PAGE };
  if (path === '/viewer.js')
    return {
      contentType: 'text/javascript',
      body: stripTypeScriptTypes(
        readFileSync(join(ROOT, 'src/components/model-viewer.ts'), 'utf8'),
      ),
    };
  const isScript = extname(path) === '.js';
  return {
    contentType: isScript ? 'text/javascript' : 'model/gltf-binary',
    body: readFileSync(join(ROOT, isScript ? path : `public${path}`)),
  };
};

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route('**/*', (route) =>
    route.fulfill(answer(new URL(route.request().url()).pathname)),
  );
  await page.goto('http://thumbnails.localhost/');
  const names = Object.entries(ENEMIES).map(([name, { hasModel }]) =>
    hasModel ? name : null,
  );
  const image = await page.evaluate(
    async ({ names, columns, cell, quality, brightness }) => {
      const canvas = document.querySelector('canvas') as HTMLCanvasElement;
      const sheet = document.createElement('canvas');
      sheet.width = columns * cell;
      sheet.height = Math.ceil(names.length / columns) * cell;
      const context = sheet.getContext('2d') as CanvasRenderingContext2D;
      context.imageSmoothingQuality = 'high';
      context.filter = `brightness(${brightness})`;
      const { createModelViewer } = await import('/viewer.js' as string);
      const viewer = createModelViewer(canvas, false);
      viewer.setPlaying(false);
      const nextFrame = () => new Promise(requestAnimationFrame);
      await nextFrame();
      await nextFrame();
      for (const [index, name] of names.entries()) {
        if (!name) continue;
        await viewer.show(`/models/enemies/${name}.glb`);
        // The viewer draws first in this frame, and the browser clears its canvas after the frame.
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            const left = (index % columns) * cell;
            const top = Math.floor(index / columns) * cell;
            context.drawImage(canvas, left, top, cell, cell);
            resolve();
          });
        });
      }
      return sheet.toDataURL('image/webp', quality);
    },
    {
      names,
      columns: COLUMNS,
      cell: CELL,
      quality: QUALITY,
      brightness: BRIGHTNESS,
    },
  );
  writeFileSync(OUTPUT, Buffer.from(image.split(',')[1], 'base64'));
} finally {
  await browser.close();
}
