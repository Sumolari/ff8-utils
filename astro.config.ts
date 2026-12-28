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
