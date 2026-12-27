import { chromium, expect, test } from '@playwright/test';
import { createViteServer } from 'vitest/node';

const MATCHES = Number(process.env.GPU_MATCHES ?? 12);
const GAMES = 24;
/** The software graphics card of a computer without a real one is slow. */
const TIME = 120_000;
const GPU_ARGS =
  process.platform === 'darwin'
    ? ['--use-angle=metal', '--enable-features=Vulkan']
    : [];

test('the graphics card plays the same matches as WebAssembly', async () => {
  test.setTimeout(TIME);
  const server = await createViteServer({
    configFile: false,
    logLevel: 'error',
    assetsInclude: ['**/*.wasm'],
    define: { __ASSET_HASHES__: {} },
    resolve: { tsconfigPaths: true },
    server: { host: 'localhost', port: 0, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  await server.listen();
  const browser = await chromium.launch({
    args: ['--enable-unsafe-webgpu', ...GPU_ARGS],
  });
  try {
    const page = await browser.newPage();
    await page.goto(`${server.resolvedUrls?.local[0]}icon.svg`);
    const results = await page.evaluate(
      async ({ games, matches }) => {
        const adapter = await navigator.gpu?.requestAdapter();
        if (!adapter) return null;
        const load = (path: string) => import(/* @vite-ignore */ path);
        const [
          { createDuelGpu },
          { randomFrom, runJob },
          { createRandomMatch },
        ] = await Promise.all([
          load('/src/logic/duel-gpu.ts'),
          load('/src/logic/solver.ts'),
          load('/src/test/random-match.ts'),
        ]);
        const gpu = await createDuelGpu(adapter, Number.POSITIVE_INFINITY);
        const random = randomFrom(9);
        const pairs = [];
        for (let index = 0; index < matches; index++) {
          const { first, match } = createRandomMatch(random, 1 + (index % 7));
          const job = {
            kind: 'race',
            match,
            move: first,
            group: 0,
            from: 0,
            count: games,
          };
          const { wanted: _, ...expected } = runJob(job);
          const { wanted: __, ...tally } = await gpu.run(job);
          pairs.push({ match, expected, tally });
        }
        return pairs;
      },
      { games: GAMES, matches: MATCHES },
    );
    test.skip(!results, 'This browser has no graphics card');
    for (const { expected, match, tally } of results ?? []) {
      expect(tally.games).toBe(GAMES);
      expect(tally.wins, JSON.stringify(match)).toBeCloseTo(expected.wins, 9);
    }
  } finally {
    await browser.close();
    await server.close();
  }
});
