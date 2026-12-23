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
      testMatch: '**/{tablet,layout,accessibility}.spec.ts',
    },
    {
      name: 'phone',
      use: { ...touch, viewport: { width: 390, height: 844 } },
      testMatch: '**/{phone,layout,accessibility}.spec.ts',
    },
  ],
  webServer: {
    command: 'node e2e/static-server.mts',
    env: { PORT: String(PORT) },
    url: `http://localhost:${PORT}/en/junctions/all`,
  },
});
