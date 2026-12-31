import { expect, type Page, test } from '@playwright/test';
import { PATHS } from '../src/i18n/routes';
import { accessibilityDefects } from './accessibility';

const { map, pointList, spellList, zoneList } = PATHS.en;

const open = async (page: Page, path: string, state: object = {}) => {
  await page.addInitScript((value) => {
    localStorage.setItem('ff8-utils.state', JSON.stringify(value));
  }, state);
  await page.goto(path);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
};
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name }).first();
const onlyOn = (...devices: string[]) =>
  test.skip(!devices.includes(test.info().project.name), 'Different device');
const stage = (page: Page) =>
  page.getByRole('group', { name: 'Map of the world' });
/** The styles change in the next frame. */
const viewOf = async (page: Page) => {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  return stage(page).evaluate((element) => {
    const { style } = element as HTMLElement;
    const read = (name: string) =>
      Number.parseFloat(style.getPropertyValue(name));
    return { x: read('--cx'), y: read('--cy'), scale: read('--unit') };
  });
};

test.describe('the states have no defects', () => {
  test.afterEach(async ({ page }) => {
    if (test.info().status === 'skipped') return;
    expect(await accessibilityDefects(page)).toEqual([]);
  });

  for (const path of [
    `${pointList}#point-10`,
    `${pointList}#point-45`,
    `${pointList}#point-138`,
    `${zoneList}#zone-93`,
    `${zoneList}#zone-17`,
    `${zoneList}#zone-219`,
    `${spellList}#ultima`,
  ])
    test(`details of ${path}`, async ({ page }) => {
      await open(page, path);
      await expect(page.getByRole('heading', { level: 3 })).toBeVisible();
    });

  for (const path of [
    pointList,
    zoneList,
    `${pointList}#point-10`,
    `${zoneList}#zone-229`,
    `${spellList}#ultima`,
    map,
  ])
    test(`${path} without spoilers`, async ({ page }) => {
      await open(page, path, { spoilers: false, story: 65 });
    });

  for (const [path, name] of [
    [`${pointList}#point-10`, 'Enlarge the picture'],
    [`${pointList}#point-138`, 'Enlarge the map'],
    [`${spellList}#ultima`, 'Enlarge the map'],
    [`${zoneList}#zone-17`, 'Enlarge the map'],
  ])
    test(`large image of ${path}`, async ({ page }) => {
      await open(page, path);
      await button(page, name).click();
      await expect(button(page, 'Zoom in')).toBeInViewport({ ratio: 1 });
    });

  for (const layer of ['Entrances to places', 'Enemies by region'])
    test(`map with the layer "${layer}"`, async ({ page }) => {
      await open(page, map);
      if (test.info().project.name === 'phone')
        await button(page, 'Layers').click();
      await page.getByRole('checkbox', { name: layer }).check();
      await page.getByRole('checkbox', { name: 'Zones' }).uncheck();
      if (layer === 'Entrances to places') return;
      await stage(page).click({ position: { x: 300, y: 620 } });
    });
});

test('the map moves and changes its scale', async ({ page }) => {
  onlyOn('computer');
  await open(page, map);
  const first = await viewOf(page);
  await expect(button(page, 'Zoom out')).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await button(page, 'Zoom in').click();
  const larger = await viewOf(page);
  expect(larger.scale).toBeCloseTo(first.scale * 1.4, 3);

  await button(page, 'Zoom in').click();
  const near = await viewOf(page);
  await page.mouse.move(700, 450);
  await page.mouse.down();
  await page.mouse.move(600, 400, { steps: 4 });
  await page.mouse.up();
  const moved = await viewOf(page);
  expect(moved.x).toBeCloseTo(near.x + 100 / near.scale, 0);
  await expect(page.getByRole('region', { name: 'Zone' })).toHaveCount(0);

  await page.mouse.wheel(0, -400);
  expect((await viewOf(page)).scale).toBeGreaterThan(moved.scale);
  await stage(page).focus();
  await page.keyboard.press('ArrowLeft');
  const small = page.locator('[data-mini-map]');
  await small.click({ position: { x: 20, y: 120 } });
  const last = await viewOf(page);
  expect(last.x).toBeLessThan(moved.x);
});

for (const [name, path, opener] of [
  ['map', map, ''],
  ['large map', `${zoneList}#zone-17`, 'Enlarge the map'],
  ['large picture', `${zoneList}#zone-93`, 'Enlarge the picture'],
])
  test(`the ${name} disables its zoom buttons at the limits`, async ({
    page,
  }) => {
    await open(page, path);
    if (opener) await button(page, opener).click();
    const zoomIn = button(page, 'Zoom in');
    const zoomOut = button(page, 'Zoom out');
    for (const [used, other] of [
      [zoomIn, zoomOut],
      [zoomOut, zoomIn],
    ]) {
      await expect(async () => {
        await used.click();
        await expect(used).toHaveAttribute('aria-disabled', 'true', {
          timeout: 50,
        });
      }).toPass();
      await expect(other).toHaveAttribute('aria-disabled', 'false');
    }
  });

for (const [path, opener] of [
  [`${zoneList}#zone-17`, 'Enlarge the map'],
  [`${zoneList}#zone-93`, 'Enlarge the picture'],
])
  test(`the small button closes the dialog of ${path}`, async ({ page }) => {
    await open(page, path);
    await button(page, opener).click();
    const dialog = page.getByRole('dialog').last();
    const close = dialog.getByRole('button', { name: 'Close' });
    await expect(close).toBeFocused();
    const [top, bottom] = [
      await close.boundingBox(),
      await button(page, 'Zoom in').boundingBox(),
    ];
    if (!top || !bottom) throw new Error('A button is not visible');
    expect(top.x).toBeCloseTo(bottom.x, 0);
    expect(top.y + top.height).toBeLessThan(bottom.y);
    await close.click();
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeHidden();
    await expect(button(page, opener)).toBeVisible();
  });

test('a finger moves the map and selects a point', async ({ page }) => {
  onlyOn('phone');
  await open(page, map);
  const before = await viewOf(page);
  const client = await page.context().newCDPSession(page);
  const send = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    at: number[][],
  ) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: at.map(([x, y], id) => ({ x, y, id })),
    });
  await send('touchStart', [[200, 500]]);
  await send('touchMove', [[180, 460]]);
  await send('touchMove', [[150, 400]]);
  await send('touchEnd', []);
  const moved = await viewOf(page);
  expect(moved.y).toBeGreaterThan(before.y + 50);
  await send('touchStart', [
    [150, 400],
    [250, 400],
  ]);
  await send('touchMove', [
    [100, 400],
    [300, 400],
  ]);
  await send('touchEnd', []);
  expect((await viewOf(page)).scale).toBeCloseTo(moved.scale * 2, 1);

  await open(page, `${map}#point-138`);
  await page.locator('[data-point="138"]').tap();
  await expect(page.getByRole('dialog')).toContainText('Column 45, row 30');
});

test('a click on the map selects a zone and a point', async ({ page }) => {
  onlyOn('computer', 'tablet');
  await open(page, `${map}#zone-17`);
  const panel = page.getByRole('region', { name: 'Zone' });
  await expect(panel).toContainText('Shenand Hill');
  await page.locator('[data-point="138"]').click();
  await expect(page.getByRole('region', { name: 'Draw point' })).toContainText(
    'Water',
  );
  await page.getByRole('link', { name: 'Show in the list' }).click();
  await expect(page).toHaveURL(`${pointList}#point-138`);
  await expect(page.locator('tr[data-selected]')).toBeInViewport();
});

/** The small pictures have no description. */
const PLACE_PICTURE = 'img:not([alt=""], [alt="Map of the world"])';

test('the strip changes the picture', async ({ page }) => {
  await open(page, `${zoneList}#zone-93`);
  const strip = page.getByRole('list', { name: 'Parts of the zone' });
  const picture = page.locator(PLACE_PICTURE);
  const first = await picture.getAttribute('src');
  await strip.getByRole('button', { name: 'Exit A' }).click();
  await expect(picture).not.toHaveAttribute('src', first ?? '');
});

test('the strip goes to other zones', async ({ page }) => {
  await open(page, `${zoneList}#zone-93`);
  const strip = page.getByRole('list', { name: 'Parts of the zone' });
  await strip.getByRole('link', { name: /Hotel/ }).click();
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(/Hotel/);
});

test('the letters on the picture show and open the linked places', async ({
  page,
}, { project }) => {
  await open(page, `${zoneList}#zone-93`);
  const picture = page.locator(PLACE_PICTURE);
  const frame = page.locator('[data-still]').filter({ has: picture });
  const hotel = frame.getByRole('link', { name: 'Exit D' });
  const name = hotel.getByText('Hotel');
  const target = `/${sceneOf(
    await page
      .getByRole('list', { name: 'Parts of the zone' })
      .getByRole('link', { name: 'Exit D' })
      .locator('img')
      .getAttribute('src'),
  )}.`;
  await expect(name).toBeHidden();
  if (project.name === 'computer') {
    await hotel.hover();
    await expect(name).toBeVisible();
  }
  await hotel.click();
  const title = page.getByRole('heading', { level: 3 });
  await expect(title).toHaveText(/Hotel/);
  await expect.poll(() => picture.getAttribute('src')).toContain(target);

  await open(page, `${zoneList}#zone-83`);
  const first = await picture.getAttribute('src');
  await frame.getByRole('button', { name: 'Exit B' }).click();
  await expect(picture).not.toHaveAttribute('src', first ?? '');
});

const sceneOf = (source: string | null) =>
  source?.split('/').at(-1)?.split('.')[0];

for (const from of ['letter', 'strip'])
  test(`the ${from} of a draw point opens the linked picture of its zone`, async ({
    page,
  }) => {
    await open(page, `${pointList}#point-10`);
    const strip = page.getByRole('list', { name: 'Parts of the zone' });
    const picture = page.locator(PLACE_PICTURE);
    const place =
      from === 'strip'
        ? strip
        : page.locator('[data-still]').filter({ has: picture });
    const first = await picture.getAttribute('src');
    const target = await strip
      .getByRole('link', { name: 'Exit A' })
      .locator('img')
      .getAttribute('src');
    await place.getByRole('link', { name: 'Exit A' }).click();
    const linked = page
      .getByRole('dialog', { name: 'Zone' })
      .locator(PLACE_PICTURE);
    await expect(linked).not.toHaveAttribute('src', first ?? '');
    expect(sceneOf(await linked.getAttribute('src'))).toBe(sceneOf(target));
  });

test('the letter of a large picture closes it and selects the zone', async ({
  page,
}) => {
  // The phone shows only the part of the picture near the draw point.
  onlyOn('computer', 'tablet');
  await open(page, `${zoneList}#zone-93`);
  await button(page, 'Enlarge the picture').click();
  const viewer = page.getByRole('dialog', { name: /Dollet/ }).last();
  await viewer.locator('a[data-placed]').first().click();
  await expect(button(page, 'Zoom in')).toBeHidden();
  await expect(page.locator('tr[data-selected]')).toHaveAttribute(
    'data-name',
    '97',
  );
});

test('the mark of a large picture opens the point above it', async ({
  page,
}) => {
  await open(page, `${zoneList}#zone-93`);
  await button(page, 'Enlarge the picture').click();
  const viewer = page.getByRole('dialog', { name: /Dollet/ }).last();
  await viewer.locator('a[data-point="10"]').first().click();
  const point = page.getByRole('dialog', { name: 'Draw point' });
  await expect(point.getByRole('heading', { name: 'Silence' })).toBeVisible();
  await point.getByRole('button', { name: 'Close' }).click();
  await expect(button(page, 'Zoom in')).toBeVisible();
});

test('the strip has a shadow only where it has more pictures', async ({
  page,
}) => {
  await open(page, `${zoneList}#zone-93`);
  const strip = page.getByRole('list', { name: 'Parts of the zone' });
  const shadows = () =>
    strip.evaluate((element) =>
      ['::before', '::after'].map((name) =>
        Number(
          getComputedStyle(element.parentElement as Element, name).opacity,
        ),
      ),
    );
  await expect.poll(shadows).toEqual([0, 1]);
  await strip.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect.poll(shadows).toEqual([1, 0]);
});

test('a hidden place has a bar that shows its name', async ({ page }) => {
  await open(page, `${pointList}#point-10`, { spoilers: false, story: 0 });
  const hidden = button(page, /^Hidden place/);
  const box = await hidden.locator('.hidden-name').boundingBox();
  expect(box?.width).toBe(126);
  await hidden.click();
  await expect(
    page.getByRole('link', { name: 'Dollet- Town Square' }),
  ).toBeVisible();
});

for (const [path, state] of [
  [`${spellList}#ultima`, {}],
  [`${spellList}#ultima`, { spoilers: false, story: 65 }],
  [`${zoneList}#zone-17`, {}],
] as const)
  test(`the enemies of ${path} have a target as wide as their content (${JSON.stringify(state)})`, async ({
    page,
  }) => {
    await open(page, path, state);
    const targets = page
      .getByRole('listitem')
      .locator('a[href*="/enemies/list#"], button:has(.hidden-name)')
      .filter({ visible: true });
    await expect(targets.first()).toBeVisible();
    const extras = await targets.evaluateAll((all) =>
      all.map((target) => {
        const content = target.lastElementChild as Element;
        return (
          target.getBoundingClientRect().right -
          content.getBoundingClientRect().right
        );
      }),
    );
    for (const extra of extras) expect(extra).toBeLessThanOrEqual(1);
    const widths = await targets.evaluateAll((all) =>
      all.map(
        (target) =>
          (target.closest('li') as Element).getBoundingClientRect().right -
          target.getBoundingClientRect().right,
      ),
    );
    expect(Math.max(...widths)).toBeGreaterThan(10);
  });

for (const [path, name] of [
  [`${map}#zone-138`, /^Hidden place/],
  [`${map}#zone-138`, 'Show this place'],
  [`${zoneList}#zone-138`, 'Show this place'],
  [`${map}#zone-28`, /^Hidden place/],
] as const)
  test(`the panel of ${path} shows a hidden zone (${name})`, async ({
    page,
  }) => {
    await open(page, path, { spoilers: false, story: 0 });
    // The map of a phone shows the details only after a tap.
    test.skip(
      test.info().project.name === 'phone' && path.startsWith(map),
      'Different device',
    );
    const title = page.getByRole('heading', { level: 3 });
    await expect(title.locator('.hidden-name')).toBeVisible();
    expect(await accessibilityDefects(page)).toEqual([]);
    const hidden = button(page, name);
    await hidden.click();
    // A finger first shows the note.
    if (
      test.info().project.name === 'tablet' ||
      test.info().project.name === 'phone'
    )
      await hidden.click({ timeout: 500 }).catch(() => undefined);
    await expect(title.locator('.hidden-name')).toHaveCount(0);
    await expect(title).not.toBeEmpty();
    await expect(hidden).toHaveCount(0);
    await expect(page.locator(':focus')).toHaveCount(1);
  });

const terrain = (page: Page) => stage(page).locator('canvas');
const zoomNear = async (page: Page) => {
  for (let i = 0; i < 6; i++) await button(page, 'Zoom in').click();
  await expect(terrain(page)).toBeVisible();
  // The ground rises when the model is ready.
  await expect
    .poll(() =>
      stage(page).evaluate((element) =>
        Number((element as HTMLElement).style.getPropertyValue('--sin')),
      ),
    )
    .toBeGreaterThan(0.6);
};

test('the map shows its 3D model when it is near', async ({ page }) => {
  onlyOn('computer');
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await open(page, `${map}#point-138`);
  await expect(terrain(page)).toBeHidden();
  await zoomNear(page);
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
  expect(await accessibilityDefects(page)).toEqual([]);

  // The marks are on the model, and a click finds the zone below the pointer.
  const mark = page.locator('[data-point="138"]');
  await expect(mark).toBeInViewport({ ratio: 1 });
  const box = await mark.boundingBox();
  if (!box) throw new Error('The mark is not visible');
  await page.mouse.click(box.x + 40, box.y - 12);
  await expect(page.getByRole('region', { name: 'Zone' })).toContainText(
    'Malgo Peninsula',
  );

  const near = await viewOf(page);
  await page.mouse.move(500, 500);
  await page.mouse.down();
  await page.mouse.move(400, 420, { steps: 4 });
  await page.mouse.up();
  const moved = await viewOf(page);
  expect(moved.x).toBeGreaterThan(near.x);
  expect(moved.y).toBeGreaterThan(near.y);
});

for (const [width, height] of [
  [1440, 900],
  [1180, 820],
  [820, 1180],
  [720, 900],
])
  test(`the panel moves and covers no control of the map at ${width} × ${height}`, async ({
    page,
  }) => {
    onlyOn('computer');
    await page.setViewportSize({ width, height });
    await open(page, map);
    await page.getByRole('checkbox', { name: 'Entrances' }).check();
    // The small map appears when a part of the world is out of view.
    await button(page, 'Zoom in').click();
    const controls = [
      stage(page),
      page.getByRole('group', { name: 'Layers' }),
      button(page, 'Zoom in'),
      button(page, 'Zoom out'),
      page.locator('[data-mini-map]'),
      page.getByRole('banner'),
    ];
    const boxes = () =>
      Promise.all(controls.map((control) => control.boundingBox()));
    const free = await boxes();
    for (const name of ['zone-83', 'point-138', 'zone-28']) {
      await open(page, `${map}#${name}`);
      const panel = page.getByRole('region', { name: /^(Zone|Draw point)$/ });
      await expect(panel).toBeVisible();
      const present = await boxes();
      expect(present).toEqual(free);
      const cover = await panel.boundingBox();
      if (!cover) throw new Error('The panel is not visible');
      for (const box of present.slice(1)) {
        if (!box) throw new Error('A control is not visible');
        const isApart =
          box.x + box.width <= cover.x ||
          cover.x + cover.width <= box.x ||
          box.y + box.height <= cover.y ||
          cover.y + cover.height <= box.y;
        expect(isApart).toBe(true);
      }
      if (name !== 'point-138') continue;
      const mark = await page.locator('[data-point="138"]').boundingBox();
      if (!mark) throw new Error('The mark is not visible');
      expect(mark.x + mark.width).toBeLessThan(cover.x);
    }
  });

for (const zooms of [0, 6])
  test(`the map moves away from the selected place after ${zooms} zooms`, async ({
    page,
  }) => {
    onlyOn('computer');
    await open(page, `${map}#point-138`);
    for (let i = 0; i < zooms; i++) await button(page, 'Zoom in').click();
    if (zooms) await expect(terrain(page)).toBeVisible();
    const mark = page.locator('[data-point="138"]');
    await expect(mark).toBeInViewport();
    const start = await viewOf(page);
    for (let i = 0; i < 3; i++) {
      await page.mouse.move(850, 650);
      await page.mouse.down();
      await page.mouse.move(300, 350, { steps: 6 });
      await page.mouse.up();
    }
    const moved = await viewOf(page);
    expect(moved.x).toBeGreaterThan(start.x + 100);
    // The map stays there, and so does the panel.
    await page.waitForTimeout(600);
    expect(await viewOf(page)).toEqual(moved);
    await expect(mark).not.toBeInViewport();
    await expect(
      page.getByRole('region', { name: 'Draw point' }),
    ).toBeVisible();
  });

test('the map loads its best version when the user goes nearer', async ({
  page,
}) => {
  onlyOn('computer');
  await open(page, map);
  const image = page.getByRole('img', { name: 'Map of the world' });
  const version = () =>
    image.evaluate((element: HTMLImageElement) => element.currentSrc);
  await expect.poll(version).toMatch(/pictures\/\d+\/world-map/);
  await button(page, 'Zoom in').click();
  await expect.poll(version).toMatch(/pictures\/world-map/);
});

test('the image fills the small map', async ({ page }) => {
  await open(page, map);
  await button(page, 'Zoom in').click();
  const [inside, image] = await page
    .locator('[data-mini-map]')
    .evaluate((box) => [
      [box.clientWidth, box.clientHeight],
      [
        box.querySelector('img')?.clientWidth,
        box.querySelector('img')?.clientHeight,
      ],
    ]);
  expect(image).toEqual(inside);
});

test('the links at the end of the details scroll, and the close button stays', async ({
  page,
}) => {
  onlyOn('phone');
  await open(page, `${zoneList}#zone-51`);
  const dialog = page.getByRole('dialog');
  const link = dialog.getByRole('link', { name: 'Show on the map' });
  const close = dialog.getByRole('button', { name: 'Close', exact: true });
  await expect(close).toBeInViewport({ ratio: 1 });
  await expect(link).not.toBeInViewport();
  await link.scrollIntoViewIfNeeded();
  await expect(link).toBeInViewport({ ratio: 1 });
  await expect(close).toBeInViewport({ ratio: 1 });
});

test('the shadows of the details reach the edges of the dialog', async ({
  page,
}) => {
  onlyOn('phone');
  await open(page, `${zoneList}#zone-51`);
  const dialog = page.getByRole('dialog');
  const body = dialog.locator('[data-scroll="y"]').first();
  await expect(body).toBeVisible();
  const [scrolled, shadows, parts] = await body.evaluate((element) => {
    element.scrollTop = 100;
    const widthOf = (target: Element, name: string) =>
      Math.round(Number.parseFloat(getComputedStyle(target, name).width));
    return [
      [element.scrollTop, element.clientWidth],
      [widthOf(element, '::before'), widthOf(element, '::after')],
      [...element.querySelectorAll('[data-scroll]')].map(
        (part) => getComputedStyle(part, '::before').content,
      ),
    ];
  });
  expect(scrolled[0]).toBe(100);
  expect(shadows).toEqual([scrolled[1], scrolled[1]]);
  expect(parts).toEqual(['none']);
  const window = await dialog.boundingBox();
  const area = await body.boundingBox();
  const border = 2;
  expect((area?.y ?? 0) - (window?.y ?? 0)).toBeLessThanOrEqual(16);
  expect(area?.width).toBeCloseTo((window?.width ?? 0) - 2 * border, 0);
});

test('the map of a dialog shows its 3D model', async ({ page }) => {
  await page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    const kinds: string[] = [];
    Object.assign(window, { kinds });
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof getContext>
    ) {
      kinds.push(args[0]);
      return getContext.apply(this, args);
    } as typeof getContext;
  });
  await open(page, `${zoneList}#zone-17`);
  await button(page, 'Enlarge the map').click();
  const large = page.getByRole('group', { name: /Shenand Hill/ });
  for (let i = 0; i < 4; i++) await button(page, 'Zoom in').click();
  await expect(large.locator('canvas')).toBeVisible();
  // A second model on the same canvas loses its context when the first one closes.
  const kinds = await page.evaluate(
    () => (window as unknown as { kinds: string[] }).kinds,
  );
  expect(kinds).toEqual(['webgl2']);
});

test('the map stays flat without WebGL', async ({ page }) => {
  onlyOn('computer');
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await open(page, map);
  for (let i = 0; i < 9; i++)
    await button(page, 'Zoom in').click({ force: true });
  await expect(button(page, 'Zoom in')).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect((await viewOf(page)).scale).toBe(3);
  await expect(terrain(page)).toBeHidden();
});

for (const [zone, point, spell] of [
  [93, 10, 'Silence'],
  [87, 8, 'Cure'],
] as const)
  test(`the mark ${point} of a zone has a name and a link`, async ({
    page,
  }) => {
    await open(page, `${zoneList}#zone-${zone}`);
    const mark = page.locator(`a[data-point="${point}"]`);
    const name = mark.getByText(spell);
    await expect(name).toBeHidden();
    if (test.info().project.name === 'computer') {
      await mark.hover();
      await expect(name).toBeVisible();
    }
    await mark.click();
    await expect(
      page
        .getByRole('dialog', { name: 'Draw point' })
        .getByRole('heading', { level: 3 }),
    ).toHaveText(spell);
  });

test('the strip has only the exits, and the map at its end', async ({
  page,
}) => {
  onlyOn('computer');
  await open(page, `${zoneList}#zone-83`);
  const strip = page.getByRole('list', { name: 'Parts of the zone' });
  await expect(strip.getByRole('listitem')).toHaveCount(5);
  await strip.getByRole('button', { name: 'Exit B' }).click();
  await expect(strip.getByRole('listitem')).toHaveCount(3);
  const [list, last] = [
    await strip.boundingBox(),
    await strip.getByRole('link', { name: 'Map' }).boundingBox(),
  ];
  if (!list || !last) throw new Error('The strip is not visible');
  const padding = 16;
  expect(last.x + last.width).toBeCloseTo(list.x + list.width - padding, 0);
});

test('all the images of the pages exist', async ({ page }) => {
  const failed: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400) failed.push(response.url());
  });
  await open(page, `${zoneList}#zone-229`);
  await page.waitForLoadState('networkidle');
  await open(page, `${spellList}#ultima`);
  await page.waitForLoadState('networkidle');
  expect(failed).toEqual([]);
});
