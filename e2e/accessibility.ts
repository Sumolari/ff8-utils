import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

const NAME_MISMATCH = 'label-content-name-mismatch';

export const accessibilityDefects = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .options({
      // This rule is not active by default.
      rules: { 'target-size': { enabled: true } },
      // Without the details of the elements that are correct, axe is much faster.
      resultTypes: ['violations'],
    })
    // The other mode opens one more page to join the results of the iframes, and the site has none.
    .setLegacyMode()
    .analyze();
  const defects = violations.flatMap(({ id, nodes }) =>
    nodes
      // A slot shows "STR", and its accessible name has the full text: "Strength: Ultima 100".
      .filter(({ html }) => id !== NAME_MISMATCH || !html.includes('data-slot'))
      // The border of the steps of a script is narrow, but the line above it has the same action.
      .filter(
        ({ html }) => id !== 'target-size' || !html.includes('data-border'),
      )
      // The edge of a scrolled area hides a part of a button, and the scroll shows it.
      .filter(({ failureSummary }) => !failureSummary?.includes('obscured'))
      .map(({ html, failureSummary }) => `${id}: ${html}\n${failureSummary}`),
  );
  return [...defects, ...(await contrastDefects(page))];
};

/**
 * axe does not measure the contrast on gradients, of short texts and near the edges of a scrolled
 * area. This measures all the visible texts, with the limits of WCAG 2 AA. For the gradient of the
 * windows, it uses the lightest color: that is the worst case for the light texts.
 */
const contrastDefects = async (page: Page) => {
  const style = await page.addStyleTag({
    content: ':root { --window: #4b4b4b !important }',
  });
  const defects = await page.evaluate(() => {
    type Color = [red: number, green: number, blue: number, alpha: number];
    const parse = (color: string): Color => {
      const [red = 0, green = 0, blue = 0, alpha = 1] = (
        color.match(/[\d.]+/g) ?? []
      ).map(Number);
      return [red, green, blue, alpha];
    };
    const mix = (top: Color, bottom: Color): Color => {
      const channel = (index: 0 | 1 | 2) =>
        top[index] * top[3] + bottom[index] * (1 - top[3]);
      return [channel(0), channel(1), channel(2), 1];
    };
    const backgroundOf = (element: Element | null): Color => {
      if (!element) return [0, 0, 0, 1];
      const color = parse(getComputedStyle(element).backgroundColor);
      return color[3] === 1
        ? color
        : mix(color, backgroundOf(element.parentElement));
    };
    const luminance = (color: Color) => {
      const [red, green, blue] = color.slice(0, 3).map((channel) => {
        const value = channel / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };

    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    const found = new Set<string>();
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent?.trim();
      const element = walker.currentNode.parentElement;
      if (!text || !element?.checkVisibility({ visibilityProperty: true }))
        continue;
      const { color, fontSize } = getComputedStyle(element);
      const background = backgroundOf(element);
      const levels = [
        luminance(mix(parse(color), background)),
        luminance(background),
      ].sort((a, b) => b - a);
      const contrast = (levels[0] + 0.05) / (levels[1] + 0.05);
      if (contrast < (Number.parseFloat(fontSize) >= 24 ? 3 : 4.5))
        found.add(
          `contrast ${contrast.toFixed(2)}: "${text}", ${color} on rgb(${background.slice(0, 3).map(Math.round)})`,
        );
    }
    return [...found];
  });
  await style.evaluate((element) => (element as Element).remove());
  return defects;
};
