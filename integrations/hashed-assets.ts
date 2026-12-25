import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { rename } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { type AssetHashes, hashedPath } from '../src/logic/asset-url';

// Astro copies the files of public/ with their names, so a browser can keep an old file after an
// update. This puts a hash of the content in the name of each file of the build. The code gets the
// new names from assetUrl(), and the CSS files from the plugin below. The development server and
// the unit tests use the usual names.

/** Browsers and search engines request this path without a link to it. */
const FIXED_PATHS = new Set(['/favicon.ico']);
const CSS_URL = /(url\(\s*["']?)(\/[^"')]+)/g;

const hashOf = (file: string) =>
  createHash('sha256')
    .update(readFileSync(file))
    .digest('base64url')
    .slice(0, 8);

const hashesOf = (folder: string): AssetHashes =>
  Object.fromEntries(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => join(entry.parentPath, entry.name))
      .map((file) => [`/${relative(folder, file).replaceAll(sep, '/')}`, file])
      .filter(([path]) => !FIXED_PATHS.has(path))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([path, file]) => [path, hashOf(file)]),
  );

export function hashedAssets(): AstroIntegration {
  let hashes: AssetHashes = {};
  return {
    name: 'hashed-assets',
    hooks: {
      'astro:config:setup': ({ command, config, updateConfig }) => {
        if (command === 'build')
          hashes = hashesOf(fileURLToPath(config.publicDir));
        updateConfig({
          vite: {
            define: { __ASSET_HASHES__: JSON.stringify(hashes) },
            plugins: [
              {
                name: 'hashed-assets-in-css',
                enforce: 'pre',
                transform: (code, id) =>
                  id.split('?')[0].endsWith('.css')
                    ? code.replace(
                        CSS_URL,
                        (_, start, path) => start + hashedPath(path, hashes),
                      )
                    : undefined,
              },
            ],
          },
        });
      },
      'astro:build:done': async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const paths = Object.keys(hashes);
        await Promise.all(
          paths.map((path) =>
            rename(join(root, path), join(root, hashedPath(path, hashes))),
          ),
        );
        logger.info(`Added a hash to the names of ${paths.length} files.`);
      },
    },
  };
}
