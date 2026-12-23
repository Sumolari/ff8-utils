import type { Locator, Page } from '@playwright/test';

const centerOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator} is not visible.`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** A finger on the screen. Playwright has only taps, so this uses the browser protocol. */
export const touch = async (page: Page, start: Locator) => {
  const client = await page.context().newCDPSession(page);
  const send = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    touchPoints: { x: number; y: number }[],
  ) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [await centerOf(start)]);
  return {
    moveTo: async (target: Locator) =>
      send('touchMove', [await centerOf(target)]),
    end: () => send('touchEnd', []),
  };
};
