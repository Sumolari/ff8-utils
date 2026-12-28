import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

// Astro adds no <link rel="modulepreload">, so the browser finds each module only when the module
// that imports it has loaded, and an island module only when the island script runs. This adds a
// link for each module that a page needs, so the browser requests all of them after the HTML.

const ENTRY =
  /<script type="module" src="([^"]+\.js)"|(?:component|renderer)-url="([^"]+\.js)"/g;
/** The attribute of <html> with the name of the page. */
const PAGE = /<html[^>]* data-page="(\w+)"/;
const PAGE_FILE = /\/components\/pages\/(\w+)\.tsx$/;
const STATIC_IMPORT = /(?:import|from)\s*"(\.\/[^"]+\.js)"/g;

async function htmlFiles(dir: string) {
  const entries = await readdir(dir, { recursive: true });
  return entries
    .filter((entry) => entry.endsWith('.html'))
    .map((entry) => join(dir, entry));
}

export function modulePreload(): AstroIntegration {
  /** The file of each page of src/components/pages. */
  const pages = new Map<string, string>();
  return {
    name: 'module-preload',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => {
        updateConfig({
          vite: {
            plugins: [
              {
                name: 'page-files',
                generateBundle(_, bundle) {
                  if (this.environment.config.consumer !== 'client') return;
                  for (const chunk of Object.values(bundle)) {
                    if (chunk.type !== 'chunk') continue;
                    const [, page] =
                      PAGE_FILE.exec(chunk.facadeModuleId ?? '') ?? [];
                    if (page) pages.set(page, `/${chunk.fileName}`);
                  }
                },
              },
            ],
          },
        });
      },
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
          const page = pages.get(PAGE.exec(html)?.[1] ?? '');
          if (page) await visit(page);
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
