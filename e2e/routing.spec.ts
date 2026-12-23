import { expect, test } from '@playwright/test';
import { LANGUAGES, PAGES, PATHS, REDIRECTS } from '../src/i18n/routes';

for (const [from, to] of Object.entries(REDIRECTS)) {
  test(`${from} redirects to ${to}`, async ({ page }) => {
    await page.goto(from);
    await expect(page).toHaveURL(to);
    await expect(page.getByRole('main')).toBeVisible();
  });
}

for (const language of LANGUAGES) {
  for (const name of PAGES) {
    const path = PATHS[language][name];
    test(`${path} works without errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', ({ message }) => errors.push(message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page).toHaveTitle(/ – .*Final Fantasy VIII/);
      await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
}

test('the header opens each page and changes the language', async ({
  page,
}) => {
  await page.goto(PATHS.en.all);
  await page.getByRole('link', { name: 'Best junctions' }).click();
  await expect(page).toHaveURL(PATHS.en.best);
  await page.getByRole('link', { name: 'es', exact: true }).click();
  await expect(page).toHaveURL(PATHS.es.best);
  await page.getByRole('link', { name: 'Simulador de enlaces' }).click();
  await expect(page).toHaveURL(PATHS.es.builder);
});

test('the icons exist', async ({ page }) => {
  await page.goto(PATHS.en.builder);
  const icons = page.locator('link[rel="icon"], link[rel="apple-touch-icon"]');
  await expect(icons).toHaveCount(3);
  for (const icon of await icons.all()) {
    const path = await icon.getAttribute('href');
    const response = await page.request.get(path ?? '');
    expect(response.headers()['content-type']).toMatch(/^image\//);
  }
});

test('a tab opens in the same document and keeps the state', async ({ page }, {
  project,
}) => {
  test.skip(project.name === 'phone', 'The phone has a menu.');
  await page.goto(PATHS.en.all);
  await page.evaluate(() => {
    document.body.dataset.document = 'first';
  });
  const sameDocument = page.locator('body[data-document="first"]');
  const link = (name: string) =>
    page.getByRole('link', { name, exact: true }).first();
  const strength = page.getByRole('columnheader', { name: 'STR' });
  await strength.getByRole('button').click();

  await link('Best junctions').click();
  await expect(page).toHaveURL(PATHS.en.best);
  await expect(page).toHaveTitle(/^Best junctions – /);
  await expect(link('Best junctions')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('p[aria-live]')).toHaveText('Best junctions');

  await page.goBack();
  await expect(page).toHaveURL(PATHS.en.all);
  await expect(page).toHaveTitle(/^All junctions – /);
  await expect(strength).toHaveAttribute('aria-sort', 'descending');
  await page.goForward();
  await expect(page.getByRole('region', { name: 'Luck' })).toBeVisible();

  await page
    .getByRole('link', { name: /^Show all/ })
    .first()
    .click();
  await expect(page).toHaveURL(PATHS.en.all);
  await expect(page.getByRole('columnheader', { name: 'HP' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await expect(sameDocument).toHaveCount(1);

  // Astro loads the page of the other language early, from its present address.
  await link('Best junctions').click();
  await link('es').hover();
  const early = page.locator(`link[rel="prefetch"][href$="${PATHS.es.best}"]`);
  if (project.name === 'computer') await expect(early).toHaveCount(1);
  await link('es').click();
  await expect(page).toHaveURL(PATHS.es.best);
  await expect(sameDocument).toHaveCount(0);
});

test('a click with Ctrl or Command opens a tab of the browser', async ({
  page,
  context,
}, { project }) => {
  test.skip(project.name !== 'computer', 'It needs a keyboard.');
  await page.goto(PATHS.en.all);
  const opened = context.waitForEvent('page');
  await page
    .getByRole('link', { name: 'Best junctions' })
    .click({ modifiers: ['ControlOrMeta'] });
  await expect(await opened).toHaveURL(PATHS.en.best);
  await expect(page).toHaveURL(PATHS.en.all);
});

test('the menu of the phone closes when it opens a page', async ({ page }, {
  project,
}) => {
  test.skip(project.name !== 'phone', 'Only the phone has a menu.');
  await page.goto(PATHS.en.all);
  await page.getByRole('button', { name: 'Menu' }).tap();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await menu.getByRole('link', { name: 'Best junctions' }).tap();
  await expect(page).toHaveURL(PATHS.en.best);
  await expect(menu).toBeHidden();
  await expect(page.getByRole('region', { name: 'Strength' })).toBeVisible();
});
