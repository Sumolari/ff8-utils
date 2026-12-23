import { fireEvent, screen, within } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '@/state/browser';
import { renderPage } from '@/test/render';

const PHONE = '(width < 700px)';
const COMPUTER = '(width >= 1240px) and (pointer: fine)';
const useScreen = (query: string) =>
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: media === query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

const save = (junctions: object) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ junctions }));

const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('builder', () => {
  it('starts with 19 empty slots and no selection', () => {
    renderPage('builder');
    expect(screen.getAllByRole('button', { name: /: Empty$/ })).toHaveLength(
      19,
    );
    expect(screen.queryByRole('button', { pressed: true })).toBeNull();
  });

  it('junctions a spell with a click on its value, and releases it', async () => {
    useScreen(COMPUTER);
    const { user } = renderPage('builder');
    await user.click(button('HP: Empty'));
    await user.click(button('Ultima, HP: 6000'));
    expect(button('HP: Ultima 6000')).toHaveAttribute('aria-pressed', 'true');

    await user.click(button('Release Ultima from HP'));
    expect(button('HP: Empty')).toHaveFocus();
  });

  it('shows the effect of the value under the mouse', async () => {
    useScreen(COMPUTER);
    save({ hp: 'full' });
    const { user } = renderPage('builder');
    await user.click(button('HP: Full 4800'));
    await user.pointer({
      target: button('Ultima, HP: 6000'),
      coords: { clientX: 40, clientY: 80 },
    });
    expect(button('HP: Ultima 6000 (+1200)')).toBeInTheDocument();
    expect(
      screen.getByText('Ultima. HP 4800 → 6000.', { exact: false }),
    ).toBeInTheDocument();

    await user.hover(screen.getByRole('rowheader', { name: 'Fire' }));
    expect(button('HP: Full 100 (−4700)')).toBeInTheDocument();
    expect(
      button(/^Elemental Attack: Empty 50% \(\+50%\)/),
    ).toBeInTheDocument();
  });

  it('adds the defenses and shows absorption and immunity', () => {
    save({ elemDef1: 'shell', elemDef2: 'firaga', stDef1: 'death' });
    renderPage('builder');
    const totals = screen.getByRole('region', { name: 'Elemental defense' });
    expect(within(totals).getByText('Absorb 70%')).toBeInTheDocument();
    const statuses = screen.getByRole('region', { name: 'Status defense' });
    expect(within(statuses).getByText('Immune')).toBeInTheDocument();
  });

  it('has a list of spells on the tablet', async () => {
    const { user } = renderPage('builder');
    await user.click(button('Elemental Attack: Empty'));
    expect(
      screen.getByRole('heading', { name: 'Elemental Attack' }),
    ).toBeInTheDocument();
    await user.click(button(/^Firaga/));
    expect(button(/^Elemental Attack: Firaga 100%/)).toBeInTheDocument();
    await user.click(button('Release Firaga'));
    expect(button('Elemental Attack: Empty')).toBeInTheDocument();
  });

  it('has tabs on the phone, and no attack tab entry without spells', async () => {
    useScreen(PHONE);
    save({ elemAtk: 'firaga' });
    const { user } = renderPage('builder', 'es');
    const spells = screen.getByRole('region', { name: 'Magias' });
    await user.click(within(spells).getByRole('button', { name: 'Ataques' }));
    expect(within(spells).getByText('Fuego').closest('li')).toHaveTextContent(
      '100%',
    );
    expect(within(spells).queryByText('Maldición')).not.toBeInTheDocument();
    await user.click(within(spells).getByRole('button', { name: 'Defensas' }));
    expect(within(spells).getByText('Maldición')).toBeInTheDocument();
  });

  it('receives a spell from the other pages', async () => {
    location.hash = '#ultima';
    const { user } = renderPage('builder');
    expect(button('Put back')).toBeInTheDocument();
    await user.click(button(/^Strength/));
    expect(button('Strength: Ultima 100')).toBeInTheDocument();
  });

  it('cancels the movement with the Escape key', () => {
    location.hash = '#ultima';
    renderPage('builder');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('Put back')).not.toBeInTheDocument();
  });
});

describe('all junctions', () => {
  const firstSpell = () => screen.getAllByRole('rowheader')[0];

  it('sorts the spells in the two directions', async () => {
    const { user } = renderPage('all');
    expect(firstSpell()).toHaveTextContent('Ultima');
    await user.click(button(/^SPD/));
    expect(firstSpell()).toHaveTextContent('Triple');
    const header = button(/^SPD/).closest('th');
    expect(header).toHaveAttribute('aria-sort', 'descending');
    await user.click(button(/^SPD/));
    expect(header).toHaveAttribute('aria-sort', 'ascending');
    expect(firstSpell()).not.toHaveTextContent('Triple');
  });

  it('shows the details of a spell', async () => {
    save({ elemDef1: 'firaga' });
    const { user } = renderPage('all');
    expect(screen.getByText('No spell selected')).toBeInTheDocument();
    await user.click(button(/^Firaga/));
    const panel = screen.getByRole('region', { name: 'Spell' });
    expect(
      within(panel).getByRole('heading', { name: 'Firaga' }),
    ).toBeInTheDocument();
    expect(within(panel).getByText('Junctioned to Elem D 1')).toBeVisible();
    expect(within(panel).getByRole('link')).toHaveAttribute(
      'href',
      '/en/junctions/builder#firaga',
    );
  });

  it('shows the details in a dialog on the phone', async () => {
    useScreen(PHONE);
    const { user } = renderPage('all', 'es');
    await user.click(button('Artema'));
    const dialog = screen.getByRole('dialog', { name: 'Magia' });
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('best junctions', () => {
  it('has a list for each stat', () => {
    renderPage('best');
    const speed = screen.getByRole('region', { name: 'Speed' });
    expect(within(speed).getAllByRole('listitem')).toHaveLength(6);
    expect(within(speed).getAllByRole('listitem')[0]).toHaveTextContent(
      'Triple70',
    );
    expect(within(speed).getByRole('link')).toHaveAttribute(
      'href',
      '/en/junctions/all#spd',
    );
  });
});

describe('filter', () => {
  it('hides a spell', async () => {
    const { user } = renderPage('all');
    await user.click(button(/^Filter spells/));
    const dialog = screen.getByRole('dialog', { name: 'Filter spells' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Ultima' }));
    expect(within(dialog).getByText('48/50')).toBeInTheDocument();
    expect(
      screen.queryByRole('rowheader', { name: 'Ultima' }),
    ).not.toBeInTheDocument();
  });

  it('changes several spells while the mouse button is down', async () => {
    const { user } = renderPage('best');
    await user.click(button(/^Filter spells/));
    const box = (name: string) => screen.getByRole('checkbox', { name });
    await user.pointer([
      { keys: '[MouseLeft>]', target: box('Aero') },
      { target: box('Aura') },
      { target: box('Apocalypse') },
      { keys: '[/MouseLeft]' },
    ]);
    await user.pointer({ target: box('Bio') });
    expect(box('Aero')).not.toBeChecked();
    expect(box('Aura')).not.toBeChecked();
    expect(box('Apocalypse')).not.toBeChecked();
    expect(box('Bio')).toBeChecked();
  });

  it('has a message and a button when all the spells are hidden', async () => {
    const { user } = renderPage('all');
    await user.click(button(/^Filter spells/));
    await user.click(button('None'));
    await user.click(button('Close'));
    expect(screen.getByText('No spells are selected.')).toBeInTheDocument();
    await user.click(button('Filter spells'));
    await user.click(button('All'));
    expect(screen.queryByText('No spells are selected.')).toBeNull();
  });
});

describe('header', () => {
  it('links to each page and to the same page in the other language', () => {
    renderPage('best');
    const link = (name: string) => screen.getByRole('link', { name });
    expect(link('Best junctions')).toHaveAttribute('aria-current', 'page');
    expect(link('All junctions')).toHaveAttribute('href', '/en/junctions/all');
    expect(link('es')).toHaveAttribute('href', '/es/enlaces/mejores');
  });

  it('opens the filter from the menu of the phone', async () => {
    const { user } = renderPage('all', 'es');
    await user.click(button('Menú'));
    const menu = screen.getByRole('dialog', { name: 'Menú' });
    await user.click(within(menu).getByRole('button', { name: /^Filtrar/ }));
    expect(
      screen.getByRole('dialog', { name: 'Filtrar magias' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Menú' })).toBeNull();
  });
});
