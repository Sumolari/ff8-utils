import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

// Astro adds no <link rel="modulepreload">, so the browser finds each module only when the module
// that imports it has loaded, and an island module only when the island script runs. This adds a
// link for each module that a page needs, so the browser requests all of them after the HTML.

const ENTRY =
  /<script type="module" src="([^"]+\.js)"|(?:component|renderer)-url="([^"]+\.js)"/g;
const STATIC_IMPORT = /(?:import|from)\s*"(\.\/[^"]+\.js)"/g;

async function htmlFiles(dir: string) {
  const entries = await readdir(dir, { recursive: true });
  return entries
    .filter((entry) => entry.endsWith('.html'))
    .map((entry) => join(dir, entry));
}

export function modulePreload(): AstroIntegration {
  return {
    name: 'module-preload',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const imports = new Map<string, Promise<string[]>>();
        const importsOf = (url: string) => {
          let found = imports.get(url);
          if (!found) {
            found = readFile(join(root, url), 'utf8').then((code) =>
              [...code.matchAll(STATIC_IMPORT)].map(([, path]) =>
                posix.join(posix.dirname(url), path),
              ),
            );
            imports.set(url, found);
          }
          return found;
        };
        const files = await htmlFiles(root);
        for (const file of files) {
          const html = await readFile(file, 'utf8');
          const entries = [...html.matchAll(ENTRY)];
          // The browser finds a <script src> in the HTML by itself.
          const scripts = new Set(entries.map(([, script]) => script));
          const needed = new Set<string>();
          const visit = async (url: string) => {
            if (needed.has(url)) return;
            needed.add(url);
            for (const child of await importsOf(url)) await visit(child);
          };
          for (const [, script, island] of entries)
            await visit(script ?? island);
          for (const script of scripts) needed.delete(script);
          if (needed.size === 0) continue;
          const links = [...needed]
            .map((url) => `<link rel="modulepreload" href="${url}">`)
            .join('');
          await writeFile(file, html.replace('</head>', `${links}</head>`));
        }
        logger.info(`Added module preload links to ${files.length} pages.`);
      },
    },
  };
}
