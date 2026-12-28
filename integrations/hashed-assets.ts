import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { rename } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { type AssetHashes, hashedPath } from '../src/logic/asset-url';

// Astro copies the files of public/ with their names, so a browser can keep an old file after an
// update. This puts a hash of the content of its folder in the name of each file. The code gets the
// new names from assetUrl(), and the CSS files from the plugin below. The development server and
// the unit tests use the usual names.

/** Browsers and search engines request these paths without a link to them, or remember them from an old page. */
const FIXED_PATHS = new Set(['/favicon.ico', '/icon.svg', '/apple-icon.png']);
const CSS_URL = /(url\(\s*["']?)(\/[^"')]+)/g;

const filesOf = (folder: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => join(entry.parentPath, entry.name))
    .map((file) => `/${relative(folder, file).replaceAll(sep, '/')}`)
    .filter((path) => !FIXED_PATHS.has(path))
    .sort();

/** A hash for each file would be a long list, and each page loads it. The hash of a folder is sufficient. */
const hashesOf = (folder: string, paths: string[]): AssetHashes => {
  const groups = Map.groupBy(paths, (path) => {
    const end = path.lastIndexOf('/') + 1;
    return end > 1 ? path.slice(0, end) : path;
  });
  return Object.fromEntries(
    [...groups].map(([name, own]) => {
      const hash = createHash('sha256');
      for (const path of own)
        hash.update(path).update(readFileSync(join(folder, path)));
      return [name, hash.digest('base64url').slice(0, 8)];
    }),
  );
};

export function hashedAssets(): AstroIntegration {
  let paths: string[] = [];
  let hashes: AssetHashes = {};
  return {
    name: 'hashed-assets',
    hooks: {
      'astro:config:setup': ({ command, config, updateConfig }) => {
        if (command === 'build') {
          const folder = fileURLToPath(config.publicDir);
          paths = filesOf(folder);
          hashes = hashesOf(folder, paths);
        }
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
