import { screen, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { renderPage } from '@/test/render';

const example = (index: number) =>
  within(screen.getAllByRole('group', { name: 'Interactive example' })[index]);

describe('rules of Triple Triad', () => {
  it('plays an example many times, and does not change the other ones', async () => {
    const { user } = renderPage('gameRules');
    const same = example(1);
    const goal = () => same.getByRole('button', { name: /^Row 2, column 2/ });
    for (let time = 0; time < 2; time++) {
      expect(goal()).toHaveAccessibleName(/Empty, for your card/);
      await user.click(same.getByRole('button', { name: /^Caterchipillar/ }));
      await user.click(same.getByRole('button', { name: /^Row 1, column 1/ }));
      expect(goal()).toHaveAccessibleName(/Empty/);
      await user.click(same.getByRole('button', { name: /^Caterchipillar/ }));
      await user.click(goal());
      expect(goal()).toHaveAccessibleName(/Caterchipillar\. You/);
      expect(
        same.getByRole('button', { name: /^Row 1, column 2/ }),
      ).toHaveAccessibleName(/Glacial Eye\. You/);
      expect(
        example(0).getByRole('button', { name: /^Row 2, column 2/ }),
      ).toHaveAccessibleName(/Empty/);
      await user.click(same.getByRole('button', { name: 'Restart' }));
    }
  });

  it('marks the walls of the board only with the rule Same Wall', () => {
    renderPage('gameRules');
    const isWalled = screen
      .getAllByRole('group', { name: 'Interactive example' })
      .map((group) => group.querySelector('[data-walled]') !== null);
    expect(isWalled.filter(Boolean)).toHaveLength(1);
    expect(isWalled[7]).toBe(true);
  });

  it('holds only one card of the page', async () => {
    const { user } = renderPage('gameRules');
    const first = example(0).getByRole('button', { name: /^Grendel/ });
    await user.click(first);
    expect(first).toHaveAttribute('aria-pressed', 'true');
    await user.click(
      example(1).getByRole('button', { name: /^Caterchipillar/ }),
    );
    expect(first).toHaveAttribute('aria-pressed', 'false');
  });
});
