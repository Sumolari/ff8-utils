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
const linksTo = (href: string) =>
  screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('href') === href);
const dataOf = (name: string) =>
  within(screen.getByRole('region', { name: `Data of the ${name}` }));

describe('list of abilities', () => {
  const firstRow = () => screen.getAllByRole('row')[1];

  it('has groups, and the points remove them', async () => {
    open('');
    const { user } = renderPage('abilityList');
    expect(firstRow()).toHaveTextContent('Junctions 19');
    await user.click(button('Points'));
    expect(firstRow()).toHaveTextContent('250');
    await user.click(button('Points'));
    expect(firstRow()).toHaveTextContent('Junctions 19');
  });

  it('has a filter for the refinements', async () => {
    open('');
    const { user } = renderPage('abilityList');
    await user.click(button('Refinement 19'));
    expect(screen.getAllByRole('rowheader')).toHaveLength(20);
    await user.click(button(/^F Mag-RF/));
    expect(heading()).toHaveTextContent('F Mag-RF');
    expect(linksTo('/en/guardian-forces/list#ifrit')).toHaveLength(1);
    expect(dataOf('ability').getByText('Refinements')).toBeInTheDocument();
    expect(linksTo('/en/spells/list#fire').length).toBeGreaterThan(0);
  });

  it('shows the ability of the address, with its GFs and its items', () => {
    open('#ability-94');
    renderPage('abilityList');
    expect(heading()).toHaveTextContent('Familiar');
    expect(linksTo('/en/guardian-forces/list#tonberry')).toHaveLength(1);
  });

  it('tells if there is no way to learn an ability', () => {
    open('#ability-38');
    renderPage('abilityList');
    expect(
      screen.getByText(/give no way to learn this ability/),
    ).toBeInTheDocument();
  });
});

describe('list of Guardian Forces', () => {
  it('shows the one of the address', () => {
    open('#doomtrain', { story: 4000 });
    renderPage('gfList');
    expect(heading()).toHaveTextContent('Doomtrain');
    const panel = dataOf('Guardian Force');
    expect(panel.getByText('Runaway Train')).toBeInTheDocument();
    expect(linksTo('/en/items/list#item-167').length).toBeGreaterThan(0);
    expect(linksTo('/en/guardian-forces/abilities#ability-109')).toHaveLength(
      1,
    );
  });

  it('opens the 3D model', async () => {
    open('#shiva');
    const { user } = renderPage('gfList');
    await user.click(button('Show the 3D model of Shiva'));
    expect(screen.getByRole('dialog', { name: 'Shiva' })).toBeInTheDocument();
  });

  it('shows the two brothers', () => {
    open('#brothers');
    renderPage('gfList');
    expect(button('Show the 3D model of Sacred')).toBeInTheDocument();
    expect(button('Show the 3D model of Minotaur')).toBeInTheDocument();
  });

  it('hides the ones that come later, until the user shows one', async () => {
    open('#eden', { story: 0, spoilers: false });
    const { user } = renderPage('gfList');
    expect(screen.queryByText('Eden')).toBeNull();
    expect(document.body).not.toHaveTextContent('Bahamut');
    await user.click(
      within(heading()).getByRole('button', { name: 'Hidden Guardian Force' }),
    );
    expect(heading()).toHaveTextContent('Eden');
    expect(document.body).not.toHaveTextContent('Bahamut');
  });

  it('hides the characters that come later, with their affinity', async () => {
    open('#shiva', { story: 0, spoilers: false });
    const { user } = renderPage('gfList');
    const panel = dataOf('Guardian Force');
    expect(panel.getByText('Quistis').closest('li')).toHaveTextContent('640');
    for (const name of ['Zell', 'Selphie', 'Rinoa', 'Irvine', 'Seifer', 'Edea'])
      expect(panel.queryByText(name)).toBeNull();
    expect(panel.queryByText('750')).toBeNull();
    const hidden = () =>
      panel.queryAllByRole('button', { name: 'Hidden character' });
    expect(hidden()).toHaveLength(6);
    await user.click(hidden()[0]);
    expect(panel.getByText('Zell').closest('li')).toHaveTextContent('540');
    expect(hidden()).toHaveLength(5);
  });

  it('has filters', async () => {
    open('', { story: 0 });
    const { user } = renderPage('gfList');
    await user.click(button('Available 2'));
    expect(screen.getAllByRole('rowheader')).toHaveLength(2);
  });
});

it('the refinements of a spell link to their abilities', () => {
  open('#flare');
  renderPage('spellList');
  expect(
    screen
      .getAllByRole('link')
      .some((link) =>
        link
          .getAttribute('href')
          ?.startsWith('/en/guardian-forces/abilities#ability-'),
      ),
  ).toBe(true);
});

it('an item tells the ability that it teaches, or the affinity that it improves', () => {
  open('#item-42');
  const { unmount } = renderPage('itemList');
  expect(
    linksTo('/en/guardian-forces/abilities#ability-1').length,
  ).toBeGreaterThan(0);
  unmount();
  open('#item-146');
  renderPage('itemList');
  expect(dataOf('item').getByText(/improves the affinity/)).toHaveTextContent(
    'It improves the affinity with Quezacotl: +3.2.',
  );
});
