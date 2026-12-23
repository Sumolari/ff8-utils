import preact from '@astrojs/preact';
import { defineConfig, fontProviders } from 'astro/config';
import { modulePreload } from './integrations/module-preload';
import { shortClassName } from './integrations/short-class-names';
import { REDIRECTS } from './src/i18n/routes';

export default defineConfig({
  output: 'static',
  // The file of a page is en/junctions/all.html, and its path is /en/junctions/all.
  build: { format: 'file' },
  integrations: [preact(), modulePreload()],
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  vite: { css: { modules: { generateScopedName: shortClassName } } },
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
