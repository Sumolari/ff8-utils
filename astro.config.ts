import preact from '@astrojs/preact';
import { defineConfig, fontProviders } from 'astro/config';
import { buildTime } from './integrations/build-time';
import { duelWasm } from './integrations/duel-wasm';
import { hashedAssets } from './integrations/hashed-assets';
import { modulePreload } from './integrations/module-preload';
import { shortClassName } from './integrations/short-class-names';
import { startDirective } from './integrations/start-directive';
import { REDIRECTS } from './src/i18n/routes';

export default defineConfig({
  output: 'static',
  // The file of a page is en/spells/list.html, and its path is /en/spells/list.
  build: { format: 'file' },
  integrations: [
    duelWasm(),
    buildTime(),
    preact(),
    startDirective(),
    modulePreload(),
    hashedAssets(),
  ],
  prefetch: { defaultStrategy: 'hover' },
  vite: {
    assetsInclude: ['**/*.wasm'],
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                // With a file for each shared module, a page has 40 files and starts too late: the first click is lost.
                groups: [{ name: 'shared', minShareCount: 3 }],
              },
            },
          },
        },
      },
      prerender: {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                // The order of the styles is important, so they stay in one file for all the pages.
                groups: [{ name: 'styles', test: /\.css$/ }],
              },
            },
          },
        },
      },
    },
    css: { modules: { generateScopedName: shortClassName } },
  },
  // The web server does these redirects (release.json). These pages are for a server without them.
  redirects: REDIRECTS,
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Share Tech',
      cssVariable: '--font',
      fallbacks: ['Bahnschrift', 'Arial Narrow', 'sans-serif'],
      options: {
        variants: [
          {
            src: [
              './node_modules/@fontsource/share-tech/files/share-tech-latin-400-normal.woff2',
            ],
            weight: 400,
            style: 'normal',
          },
        ],
      },
    },
  ],
});
