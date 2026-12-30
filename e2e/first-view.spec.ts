import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout } from 'node:timers/promises';
import { expect, type Page, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';

// The static page must already have the layout of the device: a change when the code starts moves the
// content, and the page seems slow.
const recordMovements = (tab: Page) =>
  tab.addInitScript(() => {
    Object.assign(window, { moved: 0 });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        (window as unknown as { moved: number }).moved += (
          entry as PerformanceEntry & { value: number }
        ).value;
    }).observe({ type: 'layout-shift', buffered: true });
  });

const expectNoMovement = async (tab: Page) => {
  await expect(tab.locator('astro-island[ssr]')).toHaveCount(0);
  // The browser reports the movements after it paints.
  await tab.waitForTimeout(500);
  expect(
    await tab.evaluate(() => (window as unknown as { moved: number }).moved),
  ).toBeLessThan(0.05);
};

for (const page of [
  'builder',
  'map',
  'spellList',
  'enemyList',
  'team',
  'solver',
] as const)
  test(`the content does not move when the page starts (${page})`, async ({
    page: tab,
  }) => {
    await recordMovements(tab);
    await tab.goto(PATHS.en[page]);
    await expectNoMovement(tab);
  });

/** Sends each page in parts, as a slow network does. */
const startSlowServer = async (site: string) => {
  const server = createServer(async ({ url }, response) => {
    const answer = await fetch(new URL(url ?? '/', site));
    const type = answer.headers.get('content-type') ?? '';
    const body = Buffer.from(await answer.arrayBuffer());
    response.writeHead(answer.status, { 'content-type': type });
    const size = type.includes('html') ? Math.ceil(body.length / 8) : Infinity;
    for (let start = 0; start < body.length; start += size) {
      response.write(body.subarray(start, start + size));
      if (size < body.length) await setTimeout(100);
    }
    response.end();
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  return { server, address: `http://localhost:${port}` };
};

for (const page of ['spellList', 'enemyList', 'itemList', 'best'] as const)
  test(`the content does not move on a slow network (${page})`, async ({
    page: tab,
    baseURL,
  }) => {
    const { server, address } = await startSlowServer(baseURL as string);
    try {
      await recordMovements(tab);
      await tab.goto(address + PATHS.en[page]);
      await expect(tab.getByRole('main')).toBeVisible();
      await expectNoMovement(tab);
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });

test('the help of the builder does not change when the page starts', async ({
  browser,
  page,
}, { project }) => {
  const { viewport, hasTouch, isMobile } = project.use;
  const still = await browser.newContext({
    viewport,
    hasTouch,
    isMobile,
    javaScriptEnabled: false,
  });
  const textOf = async (tab: typeof page) => {
    await tab.goto(PATHS.en.builder);
    return tab
      .locator('p[aria-live] > [data-layout]:visible')
      .allTextContents();
  };
  const first = await textOf(await still.newPage());
  expect(first).toHaveLength(1);
  const texts = await textOf(page);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  expect(texts).toEqual(first);
  await still.close();
});
