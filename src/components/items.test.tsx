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

const open = (hash: string, state: object = { story: 1750 }) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  window.location.hash = hash;
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const heading = () => screen.getByRole('heading', { level: 3 });

describe('list of items', () => {
  const firstRow = () => screen.getAllByRole('row')[1];

  it('has groups, and a price removes them', async () => {
    open('');
    const { user } = renderPage('itemList');
    expect(firstRow()).toHaveTextContent('Recovery 20');
    await user.click(button('Buy'));
    expect(firstRow()).toHaveTextContent(/^Elixir.*50,000 G/);
    await user.click(button('Buy'));
    expect(firstRow()).toHaveTextContent('Recovery 20');
  });

  it.each([
    ['Blue Magic', 15],
    ['Stats', 7],
  ])('has a filter for the type %s', async (name, count) => {
    open('');
    const { user } = renderPage('itemList');
    await user.click(button(`${name} ${count}`));
    expect(screen.getAllByRole('rowheader')).toHaveLength(count + 1);
    expect(firstRow()).toHaveTextContent(`${name} ${count}`);
  });

  it('has a filter for all the items of the Guardian Forces', async () => {
    open('');
    const { user } = renderPage('itemList');
    await user.click(button('GF 86'));
    const groups = screen
      .getAllByRole('rowheader')
      .map(({ textContent }) => textContent)
      .filter((text) => /^GF .*\d$/.test(text ?? ''));
    expect(groups).toEqual(['GF 7', 'GF abilities 59', 'GF compatibility 20']);
  });

  it('dims the items that are not available at the point of the story', () => {
    open('', { story: 1750 });
    renderPage('itemList');
    const row = (name: string) => screen.getByText(name).closest('tr');
    expect(row('Potion')).not.toHaveAttribute('data-dim');
    expect(row('Ribbon')).toHaveAttribute('data-dim');
  });

  it('counts the items that come only from refinements', async () => {
    const row = () => screen.getByText('Dark Matter').closest('tr');
    open('', { story: 0 });
    const { unmount } = renderPage('itemList');
    expect(row()).toHaveAttribute('data-dim');
    unmount();
    open('', { story: 4000 });
    const { user } = renderPage('itemList');
    expect(row()).not.toHaveAttribute('data-dim');
    await user.click(button(/^Available/));
    expect(row()).toBeInTheDocument();
  });

  it('shows the details of the item in the address', () => {
    open('#item-7');
    renderPage('itemList');
    expect(heading()).toHaveTextContent('Phoenix Down');
    const panel = screen.getByRole('region', { name: 'Data of the item' });
    expect(panel).toHaveTextContent('500 G');
    expect(
      within(panel)
        .getAllByRole('link', { name: /Dollet/ })
        .find((link) => link.getAttribute('href')?.includes('shops')),
    ).toHaveAttribute('href', '/en/world/shops#shop-3');
  });

  it('opens the person, the other items and the periods', async () => {
    open('#item-7');
    const { user } = renderPage('itemList');
    const close = () =>
      user.click(
        within(screen.getByRole('dialog')).getByRole('button', {
          name: 'Close',
        }),
      );
    await user.click(button('Mug: all the periods'));
    expect(screen.getByRole('dialog', { name: 'Mug' })).toHaveTextContent(
      'Until: ',
    );
    await close();
    await user.click(button('You can also find other items'));
    expect(screen.getByRole('dialog')).toHaveTextContent('Nothing69%');
    expect(screen.getByRole('dialog')).toHaveTextContent('This item');
    await close();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('hides the shops that come later, until the user shows one', async () => {
    open('#item-7', { story: 65, spoilers: false });
    const { user } = renderPage('itemList');
    const hidden = () =>
      screen.queryAllByRole('button', { name: 'Hidden shop' });
    const count = hidden().length;
    expect(count).toBeGreaterThan(0);
    await user.click(hidden()[0]);
    expect(hidden().length).toBeLessThan(count);
  });
});

describe('shops', () => {
  it('of a dream hide the place until the story reaches it', () => {
    const texts = [610, 648, 750].map((story) => {
      open('#item-7', { story, spoilers: false });
      const { unmount } = renderPage('itemList');
      const text = document.body.textContent;
      unmount();
      return text?.includes("Shop in Laguna's dream");
    });
    expect(texts).toEqual([false, false, true]);
  });

  it.each([
    ['itemList', '#item-7'],
    ['shopList', '#shop-15'],
    ['shopMatrix', '#shop-15'],
  ] as const)('of a dream do not tell the place in %s%s', (page, hash) => {
    open(hash, { story: 610, spoilers: false });
    renderPage(page);
    expect(document.body).toHaveTextContent('Hidden shop');
    expect(document.body).not.toHaveTextContent('Winhill');
  });

  it('show their items with links', () => {
    open('#shop-3');
    renderPage('shopList');
    expect(heading()).toHaveTextContent('Dollet');
    expect(screen.getByRole('link', { name: 'Phoenix Down' })).toHaveAttribute(
      'href',
      '/en/items/list#item-7',
    );
  });

  it('hide the characters that join later', async () => {
    open('#shop-4', { story: 65, spoilers: false });
    const { user } = renderPage('shopList');
    const group = (name: RegExp) => screen.queryByRole('rowheader', { name });
    expect(group(/^Squall/)).toBeInTheDocument();
    expect(group(/^Rinoa/)).toBeNull();
    const show = screen.getAllByRole('button', { name: 'Show' });
    await user.click(show[0]);
    expect(screen.queryAllByRole('button', { name: 'Show' })).toHaveLength(
      show.length - 1,
    );
  });

  it('select the weapon in the address', () => {
    open('#weapon-15');
    renderPage('shopList');
    expect(document.querySelector('[data-weapon="15"]')).toHaveAttribute(
      'data-current',
    );
  });
});

describe('where to buy', () => {
  it('locks and unlocks a shop', async () => {
    open('');
    const { user } = renderPage('shopMatrix');
    const dollet = () => button('Dollet');
    await user.click(dollet());
    expect(dollet()).toHaveAttribute('aria-pressed', 'true');
    expect(heading()).toHaveTextContent('Dollet');
    await user.click(dollet());
    expect(dollet()).toHaveAttribute('aria-pressed', 'false');
  });

  it('has a mark for each item of a shop', () => {
    open('');
    renderPage('shopMatrix');
    const row = screen.getByRole('row', { name: /^Phoenix Down/ });
    expect(
      within(row).getAllByRole('img', { name: 'Always for sale' }).length,
    ).toBeGreaterThan(5);
  });
});

describe('search', () => {
  it('finds the items and the shops', async () => {
    open('');
    const { user } = renderPage('about');
    await user.click(button('Search'));
    await user.type(screen.getByRole('combobox'), 'phoenix down');
    expect(screen.getAllByRole('option')[0]).toHaveAttribute(
      'href',
      '/en/items/list#item-7',
    );
  });
});
