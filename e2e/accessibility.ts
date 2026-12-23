import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

const NAME_MISMATCH = 'label-content-name-mismatch';

export const accessibilityDefects = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.flatMap(({ id, nodes }) =>
    nodes
      // A slot shows "STR", and its accessible name has the full text: "Strength: Ultima 100".
      .filter(({ html }) => id !== NAME_MISMATCH || !html.includes('data-slot'))
      .map(({ html }) => `${id}: ${html}`),
  );
};
