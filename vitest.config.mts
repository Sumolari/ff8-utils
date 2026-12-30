import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  assetsInclude: ['**/*.wasm'],
  define: { __ASSET_HASHES__: {} },
  test: {
    environment: 'jsdom',
    include: [
      'src/**/*.test.{ts,tsx}',
      'integrations/**/*.test.ts',
      'tools/**/*.test.mts',
    ],
    globalSetup: ['integrations/duel-wasm.ts'],
    setupFiles: ['src/test/setup.ts'],
    restoreMocks: true,
    // The coverage makes the match solver and the picture reader much slower, above all on the computers of the CI.
    testTimeout: 90_000,
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
    },
  },
});
