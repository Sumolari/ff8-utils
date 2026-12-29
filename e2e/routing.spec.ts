import { expect, type Page, test } from '@playwright/test';
import { MESSAGES } from '../src/i18n/messages';
import { LANGUAGES, PAGES, PATHS, REDIRECTS } from '../src/i18n/routes';

const openFromBreadcrumb = async (
  page: Page,
  from: string,
  ...entries: string[]
) => {
  const breadcrumb = page.getByRole('banner').getByRole('navigation').first();
  await breadcrumb
    .getByRole('button', { name: from, exact: true })
    .first()
    .click();
  for (const [index, name] of entries.entries())
    await breadcrumb
      .getByRole(index === entries.length - 1 ? 'link' : 'button', {
        name,
        exact: true,
      })
      .last()
      .click();
};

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
      const files: string[] = [];
      page.on('request', (request) =>
        files.push(new URL(request.url()).pathname),
      );
      page.on('pageerror', ({ message }) => errors.push(message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page).toHaveTitle(/ – .*Final Fantasy VIII/);
      await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
      expect(errors).toEqual([]);
      // Astro gives a hash to the names of its own files.
      const withoutHash = files.filter(
        (file) => file !== path && !/^\/_astro\/|\.[\w-]{8}\.\w+$/.test(file),
      );
      expect(withoutHash).toEqual([]);
    });
  }
}

test('the breadcrumb opens each page and the header changes the language', async ({
  page,
}, { project }) => {
  test.skip(project.name === 'phone', 'The phone has the languages in a menu.');
  await page.goto(PATHS.en.spellList);
  await openFromBreadcrumb(page, 'Spells list', 'Best junctions');
  await expect(page).toHaveURL(PATHS.en.best);
  await page.getByRole('link', { name: 'es', exact: true }).click();
  await expect(page).toHaveURL(PATHS.es.best);
  await openFromBreadcrumb(
    page,
    'Mejores por atributo',
    'Simulador de enlaces',
  );
  await expect(page).toHaveURL(PATHS.es.builder);
  await openFromBreadcrumb(page, 'Magias', 'Enemigos', 'Lista de enemigos');
  await expect(page).toHaveURL(PATHS.es.enemyList);
});

test('a page of two sections stays in the selected section', async ({
  page,
}) => {
  await page.goto(PATHS.en.itemList);
  await openFromBreadcrumb(page, 'Items list', 'Shops');
  await expect(page).toHaveURL(PATHS.en.shopList);
  const section = page.getByRole('banner').locator('[data-depth="0"] button');
  await expect(section.first()).toHaveText('Items');
  await openFromBreadcrumb(page, 'Items', 'World', 'Draw points');
  await expect(page).toHaveURL(PATHS.en.pointList);
  await expect(section.first()).toHaveText('World');
  await page.reload();
  await expect(section.first()).toHaveText('Spells');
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

test('a page opens in the same document and keeps the state', async ({ page }, {
  project,
}) => {
  test.skip(project.name === 'phone', 'The phone has a menu.');
  await page.goto(PATHS.en.spellList);
  await page.evaluate(() => {
    document.body.dataset.document = 'first';
  });
  const sameDocument = page.locator('body[data-document="first"]');
  const strength = page.getByRole('columnheader', { name: 'STR' });
  await strength.getByRole('button').click();

  await openFromBreadcrumb(page, 'Spells list', 'Best junctions');
  await expect(page).toHaveURL(PATHS.en.best);
  await expect(page).toHaveTitle(/^Best junctions – /);
  await expect(page.locator('a[aria-current="page"]')).toHaveText(
    'Best junctions',
  );
  await expect(page.locator('p[aria-live]')).toHaveText('Best junctions');

  await page.goBack();
  await expect(page).toHaveURL(PATHS.en.spellList);
  await expect(page).toHaveTitle(/^Spells list – /);
  await expect(strength).toHaveAttribute('aria-sort', 'descending');
  await page.goForward();
  await expect(page.getByRole('region', { name: 'Luck' })).toBeVisible();

  await page
    .getByRole('link', { name: /^Show all/ })
    .first()
    .click();
  await expect(page).toHaveURL(PATHS.en.spellList);
  await expect(page.getByRole('columnheader', { name: 'HP' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await expect(sameDocument).toHaveCount(1);
});

test('a new language keeps the state of the page', async ({ page }, {
  project,
}) => {
  test.skip(project.name === 'phone', 'The phone has the languages in a menu.');
  await page.goto(PATHS.en.enemyList);
  await page.evaluate(() => {
    document.body.dataset.document = 'first';
  });
  const languageLink = (name: string) =>
    page.getByRole('link', { name, exact: true });
  const row = page.locator('tr[data-name="bite-bug"]');
  const heading = page
    .getByRole('region', { name: /^(Enemy|Enemigo|Ennemi|Gegner|Nemico|敵)$/ })
    .getByRole('heading', { level: 3 });
  await row.click();
  const sorted = page.locator('th[aria-sort="descending"]');
  await page
    .getByRole('columnheader', { name: 'STR' })
    .getByRole('button')
    .click();
  await expect(sorted).toHaveCount(1);
  await expect(heading).toHaveText('Bite Bug');

  for (const language of ['fr', 'it', 'ja', 'de', 'es'] as const) {
    await languageLink(language).click();
    await expect(page).toHaveURL(`${PATHS[language].enemyList}#bite-bug`);
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await expect(heading).toHaveText(MESSAGES[language].enemies['bite-bug']);
    await expect(sorted).toHaveCount(1);
    await expect(row).toBeInViewport();
  }
  await page.goBack();
  await expect(page).toHaveURL(`${PATHS.de.enemyList}#bite-bug`);
  await expect(heading).toHaveText(MESSAGES.de.enemies['bite-bug']);
  await expect(page).toHaveTitle(new RegExp(MESSAGES.de.pages.enemyList));
  await expect(page.locator('body[data-document="first"]')).toHaveCount(1);
});

test('a new language opens as a new page when its texts do not arrive', async ({
  page,
}, { project }) => {
  test.skip(project.name === 'phone', 'The phone has the languages in a menu.');
  await page.goto(PATHS.en.best);
  await page.locator('astro-island[ssr]').waitFor({ state: 'detached' });
  await page.evaluate(() => {
    document.body.dataset.document = 'first';
  });
  await page.route('**/_astro/**', (route) => route.abort());
  await page.getByRole('link', { name: 'fr', exact: true }).click();
  await expect(page).toHaveURL(PATHS.fr.best);
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.locator('body[data-document="first"]')).toHaveCount(0);
});

test('a click with Ctrl or Command opens a tab of the browser', async ({
  page,
  context,
}, { project }) => {
  test.skip(project.name !== 'computer', 'It needs a keyboard.');
  await page.goto(PATHS.en.spellList);
  await page.getByRole('button', { name: 'Spells list' }).click();
  const opened = context.waitForEvent('page');
  await page
    .getByRole('link', { name: 'Best junctions' })
    .click({ modifiers: ['ControlOrMeta'] });
  await expect(await opened).toHaveURL(PATHS.en.best);
  await expect(page).toHaveURL(PATHS.en.spellList);
});

test('the breadcrumb closes with a press outside it', async ({ page }) => {
  await page.goto(PATHS.en.enemyList);
  await page.getByRole('button', { name: 'Enemies', exact: true }).click();
  const link = page.getByRole('link', { name: 'About' });
  await expect(link).toBeInViewport({ ratio: 1 });
  await page.getByRole('row', { name: /^Bite Bug/ }).click();
  await expect(link).toBeHidden();
});

test('a click on a mark or on a disc selects its story point', async ({
  page,
}, { project }) => {
  test.skip(project.name === 'phone', 'The phone has no bar.');
  await page.goto('/en/enemies/list');
  await page.getByRole('button', { name: 'Settings' }).click();
  const slider = page.getByRole('slider', { name: 'Story point' });
  await page.getByRole('button', { name: 'Start of disc 3' }).click();
  await expect(slider).toHaveAttribute('aria-valuetext', 'Start of disc 3');
  const last = Number(await slider.getAttribute('max'));
  const box = await slider.boundingBox();
  if (!box) throw new Error('The slider is not visible');
  const thumb = 16;
  for (const index of [0, 1, 2, 10, last - 1, last]) {
    const x = box.x + thumb / 2 + ((box.width - thumb) * index) / last;
    const y = box.y + box.height / 2;
    if (project.use.hasTouch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await expect(slider).toHaveValue(String(index));
  }
});

test('a search result opens its details', async ({ page }, { project }) => {
  await page.goto(PATHS.es.about);
  await page.getByRole('button', { name: 'Buscar' }).click();
  const search = page.getByRole('combobox');
  await expect(search).toBeFocused();
  await search.fill('artema');
  await page.getByRole('option', { name: /^Artema Magias/ }).click();
  await expect(page).toHaveURL(`${PATHS.es.spellList}#ultima`);
  const details = (name: string) =>
    project.name === 'phone'
      ? page.getByRole('dialog', { name })
      : page.getByRole('region', { name, exact: true });
  await expect(
    details('Magia').getByRole('heading', { name: 'Artema' }),
  ).toBeVisible();

  await page.goto(`${PATHS.es.enemyList}#tonberry`);
  await expect(
    details('Enemigo').getByRole('heading', { name: 'Tomberi', exact: true }),
  ).toBeVisible();
  if (project.name !== 'phone')
    await expect(page.locator('tr[data-name="tonberry"]')).toBeInViewport();
});

for (const [device, viewport] of [
  ['computer', { width: 1440, height: 900 }],
  ['phone', { width: 390, height: 844 }],
] as const)
  test(`an enemy in the details of a spell opens in a dialog, and then in its list, on a ${device}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto(`${PATHS.en.spellList}#cura`);
    await page.getByRole('link', { name: /^Geezard/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Enemy' });
    await expect(
      dialog.getByRole('heading', { name: 'Geezard' }),
    ).toBeVisible();
    await expect(page).toHaveURL(`${PATHS.en.spellList}#cura`);
    await dialog.getByRole('link', { name: /^Open in the/ }).click();
    await expect(page).toHaveURL(`${PATHS.en.enemyList}#geezard`);
    await expect(page.getByRole('heading', { name: 'Geezard' })).toBeVisible();
    if (device === 'computer')
      await expect(
        page.getByRole('button', { name: 'Geezard', pressed: true }),
      ).toBeInViewport();
    await page.goBack();
    await expect(page).toHaveURL(`${PATHS.en.spellList}#cura`);
    await expect(dialog).toBeVisible();
  });

test('the breadcrumb opens under the mouse and stays open after a click', async ({
  page,
}, { project }) => {
  test.skip(project.name !== 'computer', 'It needs a mouse.');
  await page.goto(PATHS.en.enemyList);
  const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' });
  const spells = breadcrumb.getByRole('button', { name: 'Spells' });
  const link = breadcrumb.getByRole('link', { name: 'Spells list' });
  await breadcrumb.getByRole('button', { name: 'Enemies' }).first().hover();
  await spells.hover();
  await link.hover();
  await expect(link).toBeInViewport({ ratio: 1 });
  await page.mouse.move(1000, 600);
  await expect(spells).toBeHidden();

  await breadcrumb.getByRole('button', { name: 'Enemies' }).first().click();
  await spells.click();
  await page.mouse.move(1000, 600);
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(PATHS.en.spellList);
  await expect(link).toBeHidden();
});
