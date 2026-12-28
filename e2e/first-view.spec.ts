import { expect, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';

// The static page must already have the layout of the device: a change when the code starts moves the
// content, and the page seems slow.
for (const page of [
  'builder',
  'map',
  'spellList',
  'enemyList',
  'team',
] as const)
  test(`the content does not move when the page starts (${page})`, async ({
    page: tab,
  }) => {
    await tab.addInitScript(() => {
      Object.assign(window, { moved: 0 });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          (window as unknown as { moved: number }).moved += (
            entry as PerformanceEntry & { value: number }
          ).value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await tab.goto(PATHS.en[page]);
    await expect(tab.locator('astro-island[ssr]')).toHaveCount(0);
    // The browser reports the movements after it paints.
    await tab.waitForTimeout(500);
    expect(
      await tab.evaluate(() => (window as unknown as { moved: number }).moved),
    ).toBeLessThan(0.05);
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
