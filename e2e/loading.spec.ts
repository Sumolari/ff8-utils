import { expect, type Page, test } from '@playwright/test';

/** The files of the pages have the name of the page. See src/components/page-parts.ts. */
const PAGE_FILE =
  /\/_astro\/(cardList|playerList|enemyList|dialogs)\.[^/]+\.js$/;
const nameOf = (url: string) => PAGE_FILE.exec(url)?.[1];

const failFile = (page: Page, name: string) =>
  page.route(
    (url) => nameOf(url.pathname) === name,
    (route) => route.abort(),
  );

test('the HTML has a link to the code of its page only', async ({
  request,
}) => {
  const html = await (await request.get('/en/triple-triad/cards')).text();
  const links = [...html.matchAll(/modulepreload" href="([^"]+)"/g)];
  const names = links.flatMap(([, url]) => nameOf(url) ?? []);
  expect(names).toEqual(['cardList']);
});

test('the browser gets the other pages and the dialogs in advance', async ({
  page,
}) => {
  const names = new Set<string | undefined>();
  page.on('requestfinished', (request) => names.add(nameOf(request.url())));
  await page.goto('/en/triple-triad/cards');
  await expect
    .poll(() =>
      ['cardList', 'dialogs', 'enemyList', 'playerList'].every((n) =>
        names.has(n),
      ),
    )
    .toBe(true);
});

test('a page whose code does not load opens with a new document', async ({
  page,
}) => {
  await failFile(page, 'playerList');
  await page.goto('/en/triple-triad/cards');
  await page.waitForSelector('astro-island:not([ssr])', { state: 'attached' });
  await page.evaluate(() => {
    document.body.dataset.isFirst = '';
  });
  // The link can be in a closed menu.
  await page
    .locator('a[href="/en/triple-triad/players"]')
    .first()
    .dispatchEvent('click');
  await expect(page).toHaveURL(/\/en\/triple-triad\/players$/);
  await expect(page.locator('body[data-is-first]')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('a dialog opens also before its code arrives', async ({ page }) => {
  let release = () => {};
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    (url) => nameOf(url.pathname) === 'dialogs',
    async (route) => {
      await wait;
      await route.continue();
    },
  );
  await page.goto('/en/triple-triad/cards');
  await page.waitForSelector('astro-island:not([ssr])', { state: 'attached' });
  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  release();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('the icons keep their addresses, because browsers remember them', async ({
  request,
}) => {
  for (const path of ['/favicon.ico', '/icon.svg', '/apple-icon.png'])
    expect((await request.get(path)).status(), path).toBe(200);
});
