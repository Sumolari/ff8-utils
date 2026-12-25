import { screen, within } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '@/state/browser';
import { renderPage } from '@/test/render';

// jsdom has no WebGL.
vi.mock('./model-viewer', () => ({
  createModelViewer: vi.fn(() => ({
    clear: vi.fn(),
    show: vi.fn(async () => {}),
    setPlaying: vi.fn(),
    rotate: vi.fn(),
    zoom: vi.fn(),
    reset: vi.fn(),
    dispose: vi.fn(),
  })),
}));

const open = (enemy: string, state: object) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  window.location.hash = `#${enemy}`;
  return renderPage('enemyList');
};
const title = () => screen.queryByRole('heading', { name: 'Where it appears' });
const group = () => {
  const own = title()?.parentElement?.parentElement;
  if (!own) throw new Error('The group is not visible');
  return within(own);
};

describe('places of an enemy', () => {
  it('shows first the places of this part of the story', () => {
    open('geezard', { story: 750 });
    const states = group()
      .getAllByText(/^(Now|Later|No longer)$/)
      .map(({ textContent }) => textContent);
    expect(states[0]).toBe('Now');
    expect(states.at(-1)).toBe('No longer');
    expect(states).toContain('Later');
  });

  it('opens and closes a long list', async () => {
    const { user } = open('geezard', { story: 750 });
    const count = () => group().getAllByRole('link').length;
    const closed = count();
    await user.click(
      group().getByRole('button', { name: 'Show all 15 places' }),
    );
    expect(count()).toBe(closed + 9);
    await user.click(
      group().getByRole('button', { name: 'Show fewer places' }),
    );
    expect(count()).toBe(closed);
  });

  it('hides the names of the places that come later', () => {
    open('g-soldier', { story: 92, spoilers: false });
    expect(group().getAllByRole('link')).toHaveLength(4);
    expect(
      group().getAllByRole('button', { name: /hidden/i }).length,
    ).toBeGreaterThan(0);
  });

  it('tells that a boss has no random battles', () => {
    open('ifrit', { story: 750 });
    expect(group().getByText(/does not appear in random/)).toBeVisible();
  });

  it('does not show the places of a hidden enemy', () => {
    open('hidden-1', { story: 0, spoilers: false });
    expect(title()).toBeNull();
  });
});
