import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const chrome = devices['Desktop Chrome'];
const touch = { ...chrome, hasTouch: true, isMobile: true };

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    // The 3D models need WebGL, also on a computer without a graphics card.
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'computer',
      use: { ...chrome, viewport: { width: 1440, height: 900 } },
      testIgnore: '**/{phone,tablet,layout}.spec.ts',
    },
    {
      name: 'tablet',
      use: { ...touch, viewport: { width: 1180, height: 820 } },
      testMatch:
        '**/{tablet,layout,enemies,items,guardian-forces,team,cards,queen,chocobo,history,mentions,arena,rules,solver,match-import,first-view,world,accessibility,routing}.spec.ts',
    },
    {
      name: 'phone',
      use: { ...touch, viewport: { width: 390, height: 844 } },
      testMatch:
        '**/{phone,layout,enemies,items,guardian-forces,team,cards,queen,chocobo,history,mentions,arena,rules,solver,match-import,first-view,world,accessibility,routing}.spec.ts',
    },
  ],
  webServer: {
    command: 'node e2e/static-server.mts',
    env: { PORT: String(PORT) },
    url: `http://localhost:${PORT}/en/spells/list`,
  },
});
