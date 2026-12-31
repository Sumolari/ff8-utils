import { expect, type Page, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';

/** A place in Galbadia Garden with a sign, which has its text in each language. */
const POINT = '#point-39';

/** The addresses of the images that the page shows, without the hash of the build. */
const picturesOf = (page: Page) =>
  page
    .locator('img')
    .evaluateAll((all) =>
      (all as HTMLImageElement[])
        .filter(({ currentSrc }) => currentSrc.includes('/pictures/'))
        .map(({ currentSrc }) => new URL(currentSrc).pathname),
    );

for (const language of ['it', 'ja', 'de'] as const)
  test(`the pictures are the ones of the discs of the language: ${language}`, async ({
    page,
  }) => {
    const failed: string[] = [];
    page.on('response', (response) => {
      if (response.status() >= 400) failed.push(response.url());
    });
    await page.goto(`${PATHS.en.pointList}${POINT}`);
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
    const isOwn = (path: string) => path.includes(`/pictures/${language}/`);
    await expect
      .poll(async () =>
        (await picturesOf(page)).some((path) => path.includes('/pictures/en/')),
      )
      .toBe(true);
    expect((await picturesOf(page)).some(isOwn)).toBe(false);

    await page
      .locator(`a[hreflang="${language}"]`)
      .first()
      .evaluate((link) => (link as HTMLElement).click());
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await expect
      .poll(async () => (await picturesOf(page)).some(isOwn))
      .toBe(true);

    await page.goto(`${PATHS[language].pointList}${POINT}`);
    await page.waitForLoadState('networkidle');
    expect(failed).toEqual([]);
  });

test('the Japanese pages have the thumbnails of the Japanese discs', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto(PATHS.ja.enemyList);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  const sheets = requests.filter((url) => url.includes('/thumbnails'));
  expect(sheets.length).toBeGreaterThan(0);
  for (const url of sheets) expect(url).toContain('/models/ja/');
});
