import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/preact';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MESSAGES } from '@/i18n/messages';
import { PAGES } from '@/i18n/routes';
import { ALL_SPELLS } from '@/logic/spells';
import { REVEALED_KEY, STORAGE_KEY } from '@/state/browser';
import { renderPage } from '@/test/render';
import { createModelViewer } from './model-viewer';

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

/** The first button of a row has the name of the enemy. The second one is the icon. */
const enemyNames = () =>
  screen
    .getAllByRole('rowheader')
    .map((row) => within(row).getAllByRole('button')[0].textContent ?? '');

describe('builder', () => {
  it('starts with 19 empty slots and no selection', () => {
    renderPage('builder');
    expect(screen.getAllByRole('button', { name: /: Empty$/ })).toHaveLength(
      19,
    );
    expect(
      screen.queryByRole('button', { name: /: /, pressed: true }),
    ).toBeNull();
  });

  it('junctions a spell with a click on its value, and releases it', async () => {
    useScreen(COMPUTER);
    const { user } = renderPage('builder');
    await user.click(button('HP: Empty'));
    await user.click(button('Ultima, HP: 6,000'));
    expect(button('HP: Ultima 6,000')).toHaveAttribute('aria-pressed', 'false');

    await user.click(button('Release Ultima from HP'));
    expect(button('HP: Empty')).toHaveFocus();
  });

  it.each([
    ['computer', COMPUTER],
    ['phone', PHONE],
  ])('releases all the spells on a %s', async (_, screenSize) => {
    useScreen(screenSize);
    save({ hp: 'full', str: 'ultima' });
    const { user } = renderPage('builder');
    await user.click(button('Release all'));
    expect(screen.getAllByRole('button', { name: /: Empty$/ })).toHaveLength(
      19,
    );
    expect(screen.queryByRole('button', { name: 'Release all' })).toBeNull();
  });

  it('shows the effect of the value under the mouse', async () => {
    useScreen(COMPUTER);
    save({ hp: 'full' });
    const { user } = renderPage('builder');
    await user.click(button('HP: Full-life 4,800'));
    await user.pointer({
      target: button('Ultima, HP: 6,000'),
      coords: { clientX: 40, clientY: 80 },
    });
    expect(button('HP: Ultima 6,000 (+1,200)')).toBeInTheDocument();
    expect(
      screen.getByText('Ultima. HP 4,800 → 6,000.', { exact: false }),
    ).toBeInTheDocument();

    await user.hover(screen.getByRole('rowheader', { name: 'Fire' }));
    expect(button('HP: Full-life 100 (−4,700)')).toBeInTheDocument();
    expect(
      button(/^Elemental Attack: Empty 50% \(\+50%\)/),
    ).toBeInTheDocument();
  });

  it('adds the defenses and shows absorption and immunity', () => {
    save({ elemDef1: 'shell', elemDef2: 'firaga', stDef1: 'death' });
    renderPage('builder');
    const totals = screen.getByRole('region', { name: 'Elemental defense' });
    expect(within(totals).getByText('Absorbs 70%')).toBeInTheDocument();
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

describe('spells list', () => {
  const firstSpell = () => screen.getAllByRole('rowheader')[0];

  it('sorts the spells by name or from the best one', async () => {
    const { user } = renderPage('spellList');
    expect(firstSpell()).toHaveTextContent('Aero');
    await user.click(button(/^SPD/));
    expect(firstSpell()).toHaveTextContent('Triple');
    const header = button(/^SPD/).closest('th');
    expect(header).toHaveAttribute('aria-sort', 'descending');
    await user.click(button(/^SPD/));
    expect(header).not.toHaveAttribute('aria-sort');
    expect(firstSpell()).toHaveTextContent('Aero');
  });

  it('shows the details of a spell', async () => {
    save({ elemDef1: 'firaga' });
    const { user } = renderPage('spellList');
    expect(screen.getByText('No spell selected')).toBeInTheDocument();
    await user.click(button(/^Firaga/));
    const panel = screen.getByRole('region', { name: 'Spell' });
    expect(
      within(panel).getByRole('heading', { name: 'Firaga' }),
    ).toBeInTheDocument();
    expect(within(panel).getByText('Junctioned to Elem D 1')).toBeVisible();
    expect(
      within(panel).getByRole('link', { name: 'Use in the builder' }),
    ).toHaveAttribute('href', '/en/spells/junction-builder#firaga');
  });

  it('has an icon for each way to get a spell', () => {
    renderPage('spellList');
    const row = button(/^Fira$/).closest('tr') as HTMLElement;
    for (const name of [
      /^Draw from enemies/,
      /^Draw points/,
      /^Refine from items or spells/,
      /^Refine from cards/,
    ])
      expect(within(row).getByRole('img', { name })).toBeInTheDocument();
  });

  it('shows the refinements of a spell, and hides the spoilers', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ spoilers: false, story: 0 }),
    );
    const { user } = renderPage('spellList');
    await user.click(button(/^Ultima$/));
    const panel = screen.getByRole('region', { name: 'Spell' });
    expect(
      within(panel).getByRole('heading', { name: /^Refine from items/ }),
    ).toBeInTheDocument();
    expect(
      within(panel).getAllByText('Not available at this point of the story')[0],
    ).toBeInTheDocument();
    expect(
      within(panel).getAllByRole('button', { name: /^Hidden card/ })[0],
    ).toBeInTheDocument();
  });

  it('shows the details in a dialog on the phone', async () => {
    useScreen(PHONE);
    const { user } = renderPage('spellList', 'es');
    await user.click(button('Artema'));
    const dialog = screen.getByRole('dialog', { name: 'Magia' });
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

/** At this point only the cards give Flare. */
const FIRE_CAVERN = 24;

describe('best junctions', () => {
  it('has a list for each stat', () => {
    renderPage('best');
    const speed = screen.getByRole('region', { name: 'Speed' });
    expect(within(speed).getAllByRole('listitem')).toHaveLength(12);
    expect(within(speed).getAllByRole('listitem')[0]).toHaveTextContent(
      'Triple70',
    );
    expect(within(speed).getByRole('link')).toHaveAttribute(
      'href',
      '/en/spells/list#spd',
    );
  });

  it('has only the spells that the player can get', () => {
    saveState({ story: FIRE_CAVERN });
    renderPage('best');
    const strength = screen.getByRole('region', { name: 'Strength' });
    expect(within(strength).queryByText('Apocalypse')).toBeNull();
    expect(within(strength).getByText('Flare')).toBeInTheDocument();
    expect(within(strength).getAllByRole('listitem')).not.toHaveLength(0);
  });
});

describe('a spell that the player cannot get', () => {
  const hint = /^You cannot draw or refine this spell/;
  it.each([
    ['spellList', COMPUTER],
    ['builder', COMPUTER],
    ['builder', PHONE],
  ] as const)('is dim in the page %s', (page, screenSize) => {
    useScreen(screenSize);
    saveState({ story: FIRE_CAVERN });
    renderPage(page);
    const names = screen
      .getAllByTitle(hint)
      .map(({ textContent }) => textContent);
    expect(names).toContain('Float');
    expect(names).not.toContain('Cure');
    // Only the cards give it.
    expect(names).not.toContain('Flare');
  });

  it('ignores the cards if the user does not count them', async () => {
    saveState({ story: FIRE_CAVERN });
    const { user } = renderPage('spellList');
    const nameOf = (spell: string) =>
      within(screen.getByRole('rowheader', { name: spell })).getByRole(
        'button',
      );
    const flare = nameOf('Flare');
    const cardIcons = () =>
      screen.getAllByRole('img', { name: 'Refine from cards' }).length;
    const before = cardIcons();
    expect(flare).not.toHaveAttribute('title');
    await user.click(button(/^Filter spells/));
    const option = screen.getByRole('checkbox', { name: 'Refine from cards' });
    expect(option).toBeChecked();
    await user.click(option);
    expect(flare).toHaveAttribute(
      'title',
      expect.stringMatching(
        /only with sources or abilities that you do not count/,
      ),
    );
    expect(nameOf('Float')).toHaveAttribute(
      'title',
      expect.stringMatching(hint),
    );
    expect(nameOf('Cure')).not.toHaveAttribute('title');
    expect(cardIcons()).toBe(before);
    expect(localStorage.getItem(STORAGE_KEY)).toContain(
      '"sources":["enemy","point","refine"]',
    );
  });

  it.each([{ countsCards: false }, { sources: ['enemy', 'point', 'refine'] }])(
    'is not in the best junctions without the cards: %j',
    (state) => {
      saveState({ story: FIRE_CAVERN, ...state });
      renderPage('best');
      const strength = screen.getByRole('region', { name: 'Strength' });
      expect(within(strength).queryByText('Flare')).toBeNull();
      expect(within(strength).getAllByRole('listitem')).not.toHaveLength(0);
    },
  );

  it('selects the spell with its icons, and a second one does not release it', async () => {
    const { user } = renderPage('spellList');
    const row = screen.getByRole('row', { name: /^Fire / });
    const icon = (name: RegExp) => within(row).getByRole('button', { name });
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    const last = () => scroll.mock.contexts.at(-1) as Element;
    for (const [name, source] of [
      [/^Refine from cards/, 'card'],
      [/^Draw points/, 'point'],
      [/^Draw points/, 'point'],
    ] as const) {
      scroll.mockClear();
      await user.click(icon(name));
      expect(screen.getByRole('heading', { name: 'Fire' })).toBeVisible();
      expect(last()).toHaveAttribute('data-source', source);
    }
    expect(within(row).getByRole('button', { name: 'Fire' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    scroll.mockRestore();
  });

  it('has a dim icon for the enemies, if the levels of the party are too low', () => {
    const dimIcons = () =>
      screen.getAllByRole('img', { name: 'Draw from enemies (not now)' });
    saveState({ story: 0, levels: { squall: 7 }, fighters: ['squall'] });
    renderPage('spellList');
    const low = dimIcons().length;
    cleanup();
    saveState({ story: 0, levels: { squall: 100 }, fighters: ['squall'] });
    renderPage('spellList');
    expect(dimIcons().length).toBeLessThan(low);
  });
});

describe('spell filter', () => {
  it('hides a spell', async () => {
    const { user } = renderPage('spellList');
    await user.click(button('Filter spells 49/50'));
    const dialog = screen.getByRole('dialog', { name: 'Filter spells' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Ultima' }));
    expect(within(dialog).getByText('48/50')).toBeInTheDocument();
    expect(
      screen.queryByRole('rowheader', { name: 'Ultima' }),
    ).not.toBeInTheDocument();
  });

  it('changes several spells while the mouse button is down', async () => {
    const { user } = renderPage('builder');
    await user.click(button('Filter spells 49/50'));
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
    const { user } = renderPage('spellList');
    await user.click(button('Filter spells 49/50'));
    const choice = (name: string) =>
      within(screen.getByRole('region', { name: 'Spells' })).getByRole(
        'button',
        { name },
      );
    await user.click(choice('None'));
    await user.click(button('Close'));
    expect(screen.getByText('No spells are selected.')).toBeInTheDocument();
    await user.click(button('Filter spells'));
    await user.click(choice('All'));
    expect(screen.queryByText('No spells are selected.')).toBeNull();
  });

  it('shows only the available spells', async () => {
    saveState({ story: FIRE_CAVERN });
    const { user } = renderPage('spellList');
    const rows = () =>
      screen.getAllByRole('rowheader').map(({ textContent }) => textContent);
    expect(rows()).toHaveLength(49);
    await user.click(button(/^Available/));
    expect(button(`Available ${rows().length}`)).toBeInTheDocument();
    expect(rows()).toContain('Fire');
    expect(rows()).not.toContain('Ultima');
    await user.click(button('All 49'));
    expect(rows()).toHaveLength(49);
  });

  it('shows only the available spells in the builder', async () => {
    saveState({ story: FIRE_CAVERN });
    const { user } = renderPage('builder');
    expect(screen.getAllByText('Ultima')).not.toHaveLength(0);
    await user.click(button(/^Available/));
    expect(screen.queryByText('Ultima')).toBeNull();
    expect(screen.getAllByText('Fire')).not.toHaveLength(0);
  });

  it('counts only the selected sources', async () => {
    const { user } = renderPage('spellList');
    await user.click(button(/^Filter spells/));
    const source = (name: string) => screen.getByRole('checkbox', { name });
    for (const name of [
      'Draw points',
      'Refine from items or spells',
      'Refine from cards',
    ])
      await user.click(source(name));
    await user.click(button('Close'));
    await user.click(button(/^Available/));
    const rows = screen.getAllByRole('rowheader');
    const icons = screen.getAllByRole('img', { name: 'Draw from enemies' });
    expect(rows.length).toBeLessThan(49);
    expect(icons).toHaveLength(rows.length);

    await user.click(button(/^Filter spells/));
    await user.click(source('Draw from enemies'));
    await user.click(button('Close'));
    expect(screen.queryByRole('rowheader')).toBeNull();
    expect(screen.getByText(/with the selected sources/)).toBeInTheDocument();
  });

  it('counts only the selected refinement abilities', async () => {
    const { user } = renderPage('spellList');
    await user.click(button(/^Filter spells/));
    const box = (name: string) => screen.getByRole('checkbox', { name });
    const tab = () => button(/^Available/).textContent;
    const abilities = within(
      screen.getByRole('group', { name: 'Refinement abilities' }),
    );
    expect(abilities.queryByText('Card Mod')).toBeNull();
    await user.click(box('Draw from enemies'));
    await user.click(box('Draw points'));
    const all = tab();
    await user.click(box('Time Mag-RF'));
    const withoutTime = tab();
    expect(withoutTime).not.toBe(all);
    expect(localStorage.getItem(STORAGE_KEY)).toContain(
      '"skippedAbilities":[101]',
    );
    await user.click(abilities.getByRole('button', { name: 'None' }));
    expect(tab()).toMatch(/ 0$|\D0$/);
    await user.click(abilities.getByRole('button', { name: 'All' }));
    expect(tab()).toBe(all);

    await user.click(box('Refine from items or spells'));
    expect(box('Time Mag-RF')).toBeEnabled();
    await user.click(box('Refine from cards'));
    expect(box('Time Mag-RF')).toBeDisabled();
  });

  it('uses the saved refinement abilities, but not bad ones', async () => {
    saveState({ skippedAbilities: [101, 115, 'x'] });
    const { user } = renderPage('spellList');
    await user.click(button(/^Filter spells/));
    const group = screen.getByRole('group', { name: 'Refinement abilities' });
    const boxes = within(group).getAllByRole<HTMLInputElement>('checkbox');
    expect(boxes.filter(({ checked }) => !checked)).toHaveLength(1);
  });

  it.each(['spellList', 'builder'] as const)(
    'selects how the page %s shows the power',
    async (page) => {
      useScreen(COMPUTER);
      const { user } = renderPage(page);
      const view = (name: RegExp) =>
        within(
          screen.getByRole('group', { name: 'Power of the spells' }),
        ).getByRole('button', { name });
      const placesOf = (spell: string) => {
        const row = screen
          .getByRole('rowheader', { name: spell })
          .closest('tr');
        return [...(row?.querySelectorAll('td[data-place]') ?? [])].map(
          (cell) => cell.getAttribute('data-place'),
        );
      };
      expect(view(/^Only/)).toHaveAttribute('aria-pressed', 'true');
      expect(placesOf('Ultima')).toEqual([]);
      await user.click(view(/^Mark/));
      expect(view(/^Mark/)).toHaveAttribute('aria-pressed', 'true');
      expect(placesOf('Ultima')).toEqual([...'1111121211']);
      expect(placesOf('Scan')).toEqual([]);
      expect(localStorage.getItem(STORAGE_KEY)).toContain('"power":"best"');
      await user.click(view(/^Line/));
      expect(placesOf('Ultima')).toEqual([]);
    },
  );

  it('marks the best of the spells in the table', () => {
    useScreen(COMPUTER);
    saveState({ power: 'best', hidden: ['ultima'] });
    renderPage('builder');
    const cell = screen.getByRole('button', { name: /^Full-life, HP:/ });
    expect(cell.closest('td')).toHaveAttribute('data-place', '1');
  });

  it('has a message when none of the selected spells is available', async () => {
    const others = ALL_SPELLS.filter((spell) => spell !== 'ultima');
    saveState({ story: 0, hidden: others });
    const { user } = renderPage('spellList');
    await user.click(button('Available 0'));
    expect(screen.queryByRole('rowheader')).toBeNull();
    await user.click(button('Show all'));
    expect(screen.getByRole('rowheader')).toHaveTextContent('Ultima');
  });
});

const saveState = (state: object) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

describe('enemy filter', () => {
  const tab = (name: string) =>
    within(screen.getByRole('group', { name: 'Filter the list' })).getByRole(
      'button',
      { name: new RegExp(`^${name} \\d+$`) },
    );

  it('shows only the enemies of the selected type', async () => {
    saveState({ story: 648 });
    const { user } = renderPage('enemyList');
    const all = enemyNames();
    for (const [name, enemy, other] of [
      ['Available', 'Bite Bug', 'Ifrit'],
      ['Temporary', 'Elite Soldier', 'Bite Bug'],
      ['Bosses', 'Ifrit', 'Minotaur'],
      ['Optional bosses', 'Minotaur', 'Ifrit'],
    ]) {
      await user.click(tab(name));
      expect(tab(name)).toHaveAttribute('aria-pressed', 'true');
      expect(tab(name)).toHaveTextContent(`${name} ${enemyNames().length}`);
      expect(enemyNames()).toContain(enemy);
      expect(enemyNames()).not.toContain(other);
    }
    await user.click(tab('All'));
    expect(enemyNames()).toEqual(all);
  });

  it('has a message when no enemy is of the selected type', async () => {
    saveState({ story: 0 });
    const { user } = renderPage('enemyList');
    await user.click(tab('Optional bosses'));
    expect(
      screen.getByText(/^There are no enemies of this type/),
    ).toBeInTheDocument();
  });
});

describe('story and party settings', () => {
  const openPicker = async (user: ReturnType<typeof renderPage>['user']) => {
    await user.click(button('Settings'));
    await user.click(button(/Change$/));
    return within(screen.getByRole('dialog', { name: 'Story point' }));
  };

  it('shows the name of a hidden event before it selects the event', async () => {
    saveState({ spoilers: false, story: 0 });
    const { user } = renderPage('enemyList');
    const picker = await openPicker(user);
    expect(picker.getByText('Start of disc 1')).toBeInTheDocument();
    expect(picker.queryByText(/^After/)).toBeNull();
    await user.click(picker.getByRole('button', { name: /^Hidden event 2\./ }));
    const event = picker.getByRole('button', { name: /^After/ });
    expect(event).toHaveTextContent('After: Quistis compares Squall');
    expect(enemyNames()).not.toContain('Ifrit');
    await user.click(event);
    expect(screen.queryByRole('dialog', { name: 'Story point' })).toBeNull();
    expect(button(/Change$/)).toHaveTextContent('After: Quistis compares');
    expect(enemyNames()).toContain('Ifrit');
    expect(enemyNames()).not.toContain('Adel');
  });

  it('shows the names of the events before the selected point without spoilers', async () => {
    saveState({ spoilers: false, story: 65 });
    const { user } = renderPage('enemyList');
    const picker = await openPicker(user);
    expect(
      picker
        .getAllByRole('button')
        .slice(0, 5)
        .map(({ textContent }) => textContent?.split(/:|\./)[0]),
    ).toEqual([
      'Start of disc 1',
      'After',
      'After',
      'Hidden event 3',
      'Hidden event 4',
    ]);
  });

  it('starts before the last battle and shows all the events', async () => {
    const { user } = renderPage('enemyList');
    const picker = await openPicker(user);
    await user.click(picker.getByRole('button', { name: 'Disc 4' }));
    expect(picker.getAllByRole('button', { name: /^After/ })).toHaveLength(1);
    expect(
      picker.getByRole('button', { name: 'Before the last battle' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await user.click(picker.getByRole('button', { name: 'Start of disc 4' }));
    expect(button(/Change$/)).toHaveTextContent('Start of disc 4');
    expect(enemyNames()).not.toContain('Griever');
  });

  it('keeps the name of a point of the bar hidden until the user shows it', async () => {
    saveState({ spoilers: false, story: 22 });
    const { user } = renderPage('enemyList');
    await user.click(button('Settings'));
    const bar = screen.getByRole('slider', { name: 'Story point' });
    expect(bar).toHaveAttribute('aria-valuetext', 'Disc 1, hidden event 1');
    fireEvent.input(bar, { target: { value: '2' } });
    expect(bar).toHaveAttribute('aria-valuetext', 'Disc 1, hidden event 2');
    expect(enemyNames()).toContain('Ifrit');
    expect(screen.queryByText(/^After/)).toBeNull();
    await user.click(
      screen.getAllByRole('button', { name: 'Show the name' })[0],
    );
    expect(bar).toHaveAttribute(
      'aria-valuetext',
      'After: Quistis compares Squall and Seifer',
    );
    await user.click(button('Previous story point'));
    await user.click(button('Previous story point'));
    expect(bar).toHaveAttribute('aria-valuetext', 'Start of disc 1');
    expect(button('Previous story point')).toBeDisabled();
  });

  it('hides again the names that the user showed', async () => {
    saveState({ spoilers: false, story: 22 });
    const { user } = renderPage('enemyList');
    await user.click(button('Settings'));
    const bar = screen.getByRole('slider', { name: 'Story point' });
    const reset = button('Reset spoilers');
    fireEvent.input(bar, { target: { value: '2' } });
    expect(reset).toHaveAttribute('aria-disabled', 'true');
    await user.click(
      screen.getAllByRole('button', { name: 'Show the name' })[0],
    );
    expect(bar.getAttribute('aria-valuetext')).toMatch(/^After/);
    expect(sessionStorage.getItem(REVEALED_KEY)).toContain('"events":[');
    await user.click(reset);
    expect(bar).toHaveAttribute('aria-valuetext', 'Disc 1, hidden event 2');
    expect(reset).toHaveAttribute('aria-disabled', 'true');
    expect(JSON.parse(sessionStorage.getItem(REVEALED_KEY) ?? '')).toEqual({
      events: [],
      enemies: [],
      zones: [],
      names: [],
    });
  });

  it('shows the note about the spoilers after a click, until the next one', async () => {
    const { user } = renderPage('enemyList');
    await user.click(button('Settings'));
    const info = button('More information: Show spoilers');
    await user.click(info);
    expect(info).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('heading', { name: 'Story point' }));
    expect(info).toHaveAttribute('aria-expanded', 'false');
  });

  it('calculates the levels with the average of three members', async () => {
    saveState({ story: 750 });
    const { user } = renderPage('enemyList');
    await user.click(button('Settings'));
    for (const [name, level] of [
      ['Squall', '30'],
      ['Zell', '20'],
      ['Rinoa', '26'],
      ['Irvine', '90'],
    ])
      await user.type(
        screen.getByRole('spinbutton', { name: `Level of ${name}` }),
        level,
      );
    expect(screen.getByRole('checkbox', { name: 'Rinoa' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Irvine' })).toBeDisabled();
    expect(screen.getByText('Average level: 25')).toBeInTheDocument();
    await user.click(button('Close'));
    await user.click(button('Grat'));
    expect(button('Lv 20/30')).toHaveAccessibleDescription(
      'This enemy appears at level 20 or at level 30, never between them. The stats shown are for level 30.',
    );
  });

  it('shows only the members at the point of the story', async () => {
    saveState({ story: 65, levels: { squall: 10, irvine: 90 } });
    const { user } = renderPage('enemyList');
    await user.click(button('Settings'));
    expect(
      screen
        .getAllByRole('spinbutton')
        .map((input) => input.getAttribute('aria-label')),
    ).toEqual(['Level of Squall', 'Level of Zell', 'Level of Seifer']);
  });

  it('asks for the party when it changes before the next point', async () => {
    saveState({ story: 385, spoilers: false });
    const { user } = renderPage('enemyList');
    await user.click(button('Settings'));
    const names = () =>
      screen
        .getAllByRole('spinbutton')
        .map((input) => input.getAttribute('aria-label'));
    const [first, second] = screen.getAllByRole('radio');
    expect(first).toBeChecked();
    expect(names()).toEqual(['Level of Squall', 'Level of Irvine']);
    expect(first).toHaveAccessibleName(/^Squall ?Irvine/);
    expect(second).toHaveAccessibleName('Hidden event, party 2');
    await user.click(button('Show the party'));
    expect(first).toBeChecked();
    expect(second).toHaveAccessibleName(/^Quistis ?Zell ?Selphie ?\S/);
    expect(screen.queryByRole('button', { name: 'Show the party' })).toBeNull();
    await user.click(second);
    expect(first).toHaveAccessibleName('At the selected point');
    expect(second).toHaveAccessibleName(/^Quistis ?Zell ?Selphie/);
    await user.click(screen.getByRole('checkbox', { name: 'Show spoilers' }));
    expect(first).toHaveAccessibleName(/^Squall ?Irvine/);
    expect(names()).toEqual([
      'Level of Quistis',
      'Level of Zell',
      'Level of Selphie',
    ]);
    fireEvent.input(screen.getByRole('slider'), { target: { value: '0' } });
    fireEvent.input(screen.getByRole('slider'), { target: { value: '13' } });
    expect(names()).toEqual(['Level of Squall', 'Level of Irvine']);
  });

  it('explains why the user cannot junction Apocalypse', async () => {
    const { user } = renderPage('spellList');
    await user.click(button('Filter spells 49/50'));
    expect(
      screen.getByRole('checkbox', { name: /^Apocalypse/ }),
    ).toHaveAccessibleDescription(/last battle/);
  });

  it('separates the enemies that are out of the range of the party', async () => {
    saveState({ story: 498, levels: { squall: 10 }, fighters: ['squall'] });
    const { user } = renderPage('spellList');
    await user.click(button('Firaga'));
    const far = screen.getByText('Out of your level range').parentElement;
    expect(
      within(far as HTMLElement).getByRole('link', {
        name: 'Bomb (Lv 30–100)',
      }),
    ).toHaveAttribute('href', '/en/enemies/list#bomb');
  });
});

describe('header', () => {
  it('has a level for the section and a level for the page', async () => {
    const { user } = renderPage('best');
    const breadcrumb = within(
      screen.getByRole('navigation', { name: 'Breadcrumb' }),
    );
    const level = (name: string) =>
      breadcrumb.getAllByRole('button', { name })[0];
    const links = () =>
      breadcrumb
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]);
    expect(breadcrumb.queryByRole('link')).toBeNull();

    await user.click(level('Spells'));
    expect(level('Spells')).toHaveAttribute('aria-expanded', 'true');
    expect(links()).toEqual([['About', '/en/about']]);
    await user.click(level('World'));
    expect(links()).toEqual([
      ['Map', '/en/world/map'],
      ['Zones list', '/en/world/zones'],
      ['Chocobo forests', '/en/world/chocobo-forests'],
      ['Draw points', '/en/spells/draw-points'],
      ['Shops', '/en/world/shops'],
      ['About', '/en/about'],
    ]);
    await user.click(level('Items'));
    expect(links()).toEqual([
      ['Items list', '/en/items/list'],
      ['Where to buy', '/en/items/where-to-buy'],
      ['Shops', '/en/world/shops'],
      ['About', '/en/about'],
    ]);
    await user.click(level('Enemies'));
    expect(level('Enemies')).toHaveAttribute('aria-expanded', 'true');
    expect(links()).toEqual([
      ['Enemies list', '/en/enemies/list'],
      ['About', '/en/about'],
    ]);

    await user.click(level('Best junctions'));
    expect(level('Spells')).toHaveAttribute('aria-expanded', 'false');
    expect(links()).toEqual([
      ['Junction builder', '/en/spells/junction-builder'],
      ['Spells list', '/en/spells/list'],
      ['Best junctions', '/en/spells/best-junctions'],
      ['Draw points', '/en/spells/draw-points'],
      ['Team builder', '/en/guardian-forces/team-builder'],
    ]);
    expect(
      breadcrumb.getByRole('link', { name: 'Best junctions' }),
    ).toHaveAttribute('aria-current', 'page');

    await user.keyboard('{Escape}');
    expect(breadcrumb.queryByRole('link')).toBeNull();
    expect(level('Best junctions')).toHaveFocus();
  });

  it('shows a list under the mouse, and locks it with a click', async () => {
    const { user } = renderPage('best');
    const [section] = screen.getAllByRole('button', { name: 'Spells' });
    const about = () => screen.queryByRole('link', { name: 'About' });
    const child = () => screen.queryByRole('link', { name: 'Enemies list' });
    const outside = screen.getByRole('main');
    await user.hover(section);
    expect(about()).toBeInTheDocument();
    await user.hover(button('Enemies'));
    expect(child()).toBeInTheDocument();
    await user.hover(outside);
    expect(about()).toBeNull();

    await user.click(section);
    await user.hover(outside);
    expect(about()).toBeInTheDocument();
    expect(child()).toBeNull();
    await user.click(button('Enemies'));
    await user.hover(outside);
    expect(child()).toBeInTheDocument();
    await user.click(section);
    await user.hover(outside);
    expect(about()).toBeNull();

    await user.click(section);
    await user.click(outside);
    expect(about()).toBeNull();
  });

  it('links to the same page in the other language', () => {
    renderPage('best');
    expect(screen.getByRole('link', { name: 'es' })).toHaveAttribute(
      'href',
      '/es/magias/mejores',
    );
  });

  it('changes the language and keeps the selected entry and the filters', async () => {
    useScreen(COMPUTER);
    history.replaceState(null, '', '/en/enemies/list');
    const { user } = renderPage('enemyList');
    await user.click(button('Bite Bug'));
    await user.click(screen.getByRole('link', { name: 'de' }));
    await waitFor(() => expect(document.documentElement.lang).toBe('de'));
    expect(location.pathname).toBe('/de/gegner/liste');
    expect(
      screen.getByRole('heading', { name: MESSAGES.de.enemies['bite-bug'] }),
    ).toBeInTheDocument();
    expect(document.title).toContain(MESSAGES.de.pages.enemyList);
  });

  it('has the settings in the sections with game data', () => {
    renderPage('enemyList');
    expect(button('Settings')).toBeInTheDocument();
    cleanup();
    renderPage('about');
    expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull();
  });

  it('opens the settings from the menu of the phone', async () => {
    const { user } = renderPage('spellList', 'es');
    await user.click(button('Menú'));
    const menu = screen.getByRole('dialog', { name: 'Menú' });
    await user.click(within(menu).getByRole('button', { name: 'Ajustes' }));
    expect(screen.getByRole('dialog', { name: 'Ajustes' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Menú' })).toBeNull();
  });
});

describe('search', () => {
  const options = () =>
    screen.queryAllByRole('option').map(({ textContent }) => textContent);

  it('shows the pages first, and then the results', async () => {
    const { user } = renderPage('about');
    await user.click(button('Search'));
    expect(options()).toHaveLength(PAGES.length);
    await user.type(screen.getByRole('combobox'), 'bomb');
    expect(options()).toEqual([
      'BombEnemies',
      'Bomb SpiritItems',
      'Bomb FragmentItems',
      'Bomb CardTriple Triad',
    ]);
    expect(screen.getAllByRole('option')[0]).toHaveAttribute(
      'href',
      '/en/enemies/list#bomb',
    );
    await user.keyboard('zzz');
    expect(options()).toEqual([]);
    expect(
      screen.getByText('There are no results for “bombzzz”.'),
    ).toBeInTheDocument();
  });

  it('opens with a key, and the arrows and Enter open a result', async () => {
    const { user } = renderPage('about');
    await user.keyboard('/');
    await user.type(screen.getByRole('combobox'), 'ultim');
    expect(options()[0]).toBe('UltimaSpells');
    await user.keyboard('{ArrowDown}');
    const active = screen.getByRole('option', { selected: true });
    expect(active).toHaveTextContent(/^Ultima Weapon/);
    expect(screen.getByRole('combobox')).toHaveAttribute(
      'aria-activedescendant',
      active.id,
    );
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(location.pathname).toBe('/en/enemies/list');
    expect(
      screen.getByRole('heading', { name: 'Ultima Weapon' }),
    ).toBeInTheDocument();
  });
});

describe('details of a spell', () => {
  const details = async (spell: string) => {
    useScreen(COMPUTER);
    const { user } = renderPage('spellList');
    await user.click(button(spell));
    return within(screen.getByRole('region', { name: 'Spell' }));
  };

  it('names the defenses above their limit', async () => {
    const panel = await details('Bio');
    expect(panel.getByText('Absorbs 50%')).toBeInTheDocument();
    expect(panel.getByText('Immune')).toBeInTheDocument();
  });

  it('marks the enemies that the player finds only one time', async () => {
    const panel = await details('Ultima');
    const bosses = panel
      .getAllByRole('button', { name: 'Optional boss' })
      .map((icon) => icon.closest('li')?.textContent);
    expect(bosses).toEqual([
      expect.stringContaining('Omega Weapon'),
      expect.stringContaining('Ultima Weapon'),
    ]);
  });

  it('marks the enemies that are only in some parts of the story', async () => {
    const panel = await details('Cura');
    const soldier = panel.getByText(/^G-Soldier/).closest('li');
    expect(
      within(soldier as HTMLElement).getByRole('button', {
        name: 'Temporary enemy',
      }),
    ).toHaveAccessibleDescription(/only in some parts of the story/);
  });
});

describe('enemies list', () => {
  const firstEnemy = () => screen.getAllByRole('rowheader')[0];

  it('sorts the enemies by name or from the highest value', async () => {
    const { user } = renderPage('enemyList');
    expect(firstEnemy()).toHaveTextContent('Abadon');
    await user.click(button('HP'));
    expect(firstEnemy()).toHaveTextContent('Omega Weapon');
    await user.click(button('HP'));
    expect(firstEnemy()).toHaveTextContent('Abadon');
  });

  it('shows the enemy under the mouse until a click locks one', async () => {
    useScreen(COMPUTER);
    const { user } = renderPage('enemyList');
    const panel = within(screen.getByRole('region', { name: 'Enemy' }));
    const row = (name: string) => screen.getByRole('button', { name });
    expect(panel.getByText('No enemy selected')).toBeInTheDocument();

    await user.hover(row('Ifrit'));
    expect(panel.getByRole('heading', { name: 'Ifrit' })).toBeInTheDocument();
    expect(panel.getByText('Absorbs 100%')).toBeInTheDocument();
    expect(panel.getByText('Immune to all')).toBeInTheDocument();

    await user.click(button('Bomb'));
    await user.hover(row('Ifrit'));
    expect(panel.getByRole('heading', { name: 'Bomb' })).toBeInTheDocument();
    await user.click(button('Bomb'));
    await user.hover(row('Ifrit'));
    expect(panel.getByRole('heading', { name: 'Ifrit' })).toBeInTheDocument();
  });
});

describe('enemies that come later in the story', () => {
  it.each([true, false])(
    'are not in the table, with spoilers: %s',
    (spoilers) => {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ spoilers, story: 92 }),
      );
      renderPage('enemyList');
      expect(enemyNames()).toContain('Bite Bug');
      expect(document.body).not.toHaveTextContent('Omega Weapon');
      expect(document.body).not.toHaveTextContent('Hidden enemy');
    },
  );

  it('have no name in the panel without spoilers', () => {
    useScreen(COMPUTER);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ spoilers: false, story: 92 }),
    );
    history.replaceState(null, '', '/en/enemies/list#hidden-1');
    renderPage('enemyList');
    const panel = within(screen.getByRole('region', { name: 'Enemy' }));
    expect(
      panel.getByRole('heading', { name: /^Hidden enemy \d+$/ }),
    ).toBeInTheDocument();
    expect(panel.queryByText('Cards')).toBeNull();
    expect(panel.queryByRole('button', { name: /3D model/ })).toBeNull();
  });

  it('are at the end of the sources of a spell without their names', async () => {
    useScreen(COMPUTER);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ spoilers: false, story: 92 }),
    );
    const { user } = renderPage('spellList');
    await user.click(button('Curaga'));
    const later = screen.getAllByText('Later in the story')[0].parentElement;
    if (!later) throw new Error('The list has no parent.');
    const items = within(later).getAllByRole('listitem');
    for (const item of items)
      expect(item).toHaveTextContent(/Hidden enemy \d+ \(Lv /);
    expect(later.nextElementSibling).toBeNull();
    expect(document.body).not.toHaveTextContent('Tonberry King');
  });

  it.each([
    [610, false],
    [648, true],
  ])(
    'at %i, a boss that the player defeated is in its own list: %s',
    async (story, isPast) => {
      useScreen(COMPUTER);
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ story }));
      const { user } = renderPage('spellList');
      await user.click(button('Esuna'));
      const past = screen.getByText('Earlier in the story').parentElement;
      const boss = screen.getByText(/^NORG Pod|^NORG/).closest('li');
      expect(past?.contains(boss)).toBe(isPast);
    },
  );

  it('show their name after a click, or after a second tap', async () => {
    useScreen(COMPUTER);
    saveState({ spoilers: false, story: 92 });
    const { user } = renderPage('spellList');
    await user.click(button('Curaga'));
    const later = screen.getAllByText('Later in the story')[0].parentElement;
    const hidden = () =>
      within(later as HTMLElement).getAllByRole('button', {
        name: /^Hidden enemy/,
      });
    const count = hidden().length;
    expect(hidden()[0]).toHaveAccessibleDescription(/^Spoiler: press here/);
    await user.click(hidden()[0]);
    expect(hidden()).toHaveLength(count - 1);
    expect(document.activeElement).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/en\/enemies\/list#[a-z]/),
    );

    const tap = () => user.pointer({ keys: '[TouchA]', target: hidden()[0] });
    await tap();
    expect(hidden()).toHaveLength(count - 1);
    expect(hidden()[0]).toHaveAttribute('aria-expanded', 'true');
    await tap();
    expect(hidden()).toHaveLength(count - 2);
  });

  it('are in the sources of a spell with their names when the site shows the spoilers', async () => {
    useScreen(COMPUTER);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ story: 92 }));
    const { user } = renderPage('spellList');
    await user.click(button('Curaga'));
    const later = screen.getAllByText('Later in the story')[0].parentElement;
    expect(later).toHaveTextContent('Tonberry King');
    expect(later).not.toHaveTextContent('Hidden enemy');
  });

  it.each([true, false])(
    'are in two groups if they come back, and the later one has names only with spoilers: %s',
    async (spoilers) => {
      useScreen(COMPUTER);
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ spoilers, story: 498 }),
      );
      const { user } = renderPage('spellList');
      await user.click(button('Cura'));
      const past = screen.getByText('Earlier in the story').parentElement;
      const later = screen.getAllByText('Later in the story')[0].parentElement;
      expect(past).toHaveTextContent('G-Soldier');
      expect(later?.textContent?.includes('G-Soldier')).toBe(spoilers);
      expect(later?.innerHTML.includes('g-soldier')).toBe(spoilers);
      expect(later).not.toHaveTextContent('Biggs');
      expect(later?.querySelector('a') !== null).toBe(spoilers);
      const names = [...(later?.querySelectorAll('li') ?? [])].map(
        ({ textContent }) => textContent?.replace(/ \(Lv .*/, ''),
      );
      expect(new Set(names).size).toBe(names.length);
    },
  );

  it('open in the enemies list from a spell', async () => {
    useScreen(COMPUTER);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ story: 92 }));
    const { user } = renderPage('spellList');
    await user.click(button('Curaga'));
    await user.click(screen.getByRole('link', { name: /^Tonberry King/ }));
    expect(
      screen.getByRole('heading', { name: 'Tonberry King' }),
    ).toBeInTheDocument();
    expect(enemyNames()).not.toContain('Tonberry King');
  });
});

describe('enemies that the player cannot find now', () => {
  it.each([
    [610, 'NORG Pod', false],
    [648, 'NORG Pod', true],
    [648, 'Bite Bug', false],
  ])('at %i, the row of %s is dim: %s', (story, name, isDim) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ story }));
    renderPage('enemyList');
    const row = button(name);
    expect(row.closest('tr')?.hasAttribute('data-gone')).toBe(isDim);
    if (isDim) expect(row).toHaveAccessibleDescription(/^You cannot find/);
  });
});

describe('details of an enemy', () => {
  it('has the resistances and the weaknesses in two groups', async () => {
    useScreen(COMPUTER);
    const { user } = renderPage('enemyList');
    await user.click(button('Bomb'));
    const group = (name: string) =>
      screen.getByRole('heading', { name }).parentElement;
    expect(group('Elemental resistance')).toHaveTextContent('FireAbsorbs');
    expect(group('Elemental resistance')).not.toHaveTextContent('Ice');
    expect(group('Elemental weakness')).toHaveTextContent('Ice300%');
  });

  it('shows a spell in a dialog', async () => {
    useScreen(COMPUTER);
    const { user } = renderPage('enemyList');
    await user.click(button('Bomb'));
    await user.click(screen.getAllByRole('link', { name: 'Fire' })[0]);
    const dialog = within(screen.getByRole('dialog', { name: 'Spell' }));
    expect(dialog.getByRole('heading', { name: 'Fire' })).toHaveFocus();
    expect(location.pathname).not.toBe('/en/spells/list');
  });
});

describe('HP of an enemy', () => {
  it('is in the first stats, with the level and without a bar', async () => {
    const { user } = renderPage('enemyList');
    await user.click(button('Bomb'));
    const panel = within(screen.getByRole('region', { name: 'Enemy' }));
    const [level, hp, strength] = panel.getAllByRole('listitem');
    expect(level).toHaveTextContent(/^Lv 100/);
    expect(hp).toHaveTextContent(/^HP\d+,\d{3}$/);
    expect(hp.querySelector('[style*="--width"]')).toBeNull();
    expect(strength.querySelector('[style*="--width"]')).not.toBeNull();
  });

  it('is next to the name on the computer', async () => {
    useScreen(COMPUTER);
    const { user } = renderPage('enemyList');
    await user.click(button('Bomb'));
    const panel = within(screen.getByRole('region', { name: 'Enemy' }));
    const name = panel.getByRole('heading', { name: 'Bomb' });
    const [strength] = panel.getAllByRole('listitem');
    expect(name.parentElement).toHaveTextContent(/^BombLv 100.*HP \d+,\d{3}$/);
    expect(name.parentElement?.querySelector('[style*="--width"]')).toBeNull();
    expect(strength).toHaveTextContent(/^STR/);
    expect(strength.querySelector('[style*="--width"]')).not.toBeNull();
  });
});

describe('script of an enemy', () => {
  const openScript = async (name: string, language: 'en' | 'es' = 'en') => {
    const { user } = renderPage('enemyList', language);
    await user.click(button(name));
    const title = await screen.findByRole('heading', {
      name: language === 'en' ? 'On its turn' : 'En su turno',
    });
    return within(title.closest('div') as HTMLElement);
  };

  it('shows the chance, the conditions and the targets', async () => {
    const script = await openScript('Diablos');
    const turn = script.getByRole('heading', { name: 'On its turn' });
    expect(turn.parentElement).toHaveTextContent(
      'If its HP is less than 50%:67%Physical attack on a random party member33%Gravija on all the party',
    );
    const counter = script.getByRole('heading', {
      name: 'After an attack on it',
    });
    expect(counter.parentElement).toHaveTextContent(
      'If the attacker used Demi:Curaga on its attacker',
    );
  });

  it('shows the levels of an ability that changes with the level', async () => {
    const script = await openScript('Geezard');
    expect(script.getByText('Fira').closest('li')).toHaveTextContent(
      'Fire (levels 20–29), Fira (level 30+) on a random party member',
    );
  });

  it.each([
    [undefined, []],
    [10, ['Fire (levels 20–29)', 'Fira (level 30+)']],
    [20, ['Fira (level 30+)']],
  ])(
    'dims the abilities out of the range of a party of level %s',
    async (level, dim) => {
      saveState({
        story: 92,
        ...(level && { levels: { squall: level }, fighters: ['squall'] }),
      });
      const script = await openScript('Geezard');
      const ability = script.getByText('Fira').closest('li') as HTMLElement;
      const text = within(ability)
        .queryAllByTitle('Out of your level range')
        .map(({ textContent }) => textContent)
        .join();
      for (const name of ['Fire (levels 20–29)', 'Fira (level 30+)'])
        expect(text.includes(name)).toBe((dim as string[]).includes(name));
    },
  );

  it('has links to the spells, and not to the other attacks', async () => {
    const script = await openScript('Diablos');
    for (const link of script.getAllByRole('link', { name: 'Demi' }))
      expect(link).toHaveAttribute('href', '/en/spells/list#demi');
    expect(script.queryByRole('link', { name: 'Gravija' })).toBeNull();
  });

  it('has links to the other enemies, that select them', async () => {
    const script = await openScript('Elite Soldier');
    const [link] = script.getAllByRole('link', { name: 'GIM52A' });
    expect(link).toHaveAttribute('href', '/en/enemies/list#gim52a');
    await userEvent.setup().click(link);
    expect(
      await screen.findByRole('heading', { level: 3, name: 'GIM52A' }),
    ).toBeInTheDocument();
  });

  it('has the icon of an altered status before its name', async () => {
    const script = await openScript('Elite Soldier');
    const [confuse] = script.getAllByText('Confuse');
    expect(confuse.querySelector('[data-effect="confuse"]')).not.toBeNull();
    const [shell] = script.getAllByText('Shell', { selector: 'span' });
    expect(shell.querySelector('[data-effect="shell"]')).not.toBeNull();
  });

  it('hides and shows the steps of a condition', async () => {
    const script = await openScript('Diablos');
    const user = userEvent.setup();
    const attacks = script.getAllByText('Gravija').length;
    const [, border] = script.getAllByRole('button', { name: 'Hide script' });
    await user.click(border);
    expect(script.getAllByText('Gravija')).toHaveLength(attacks - 1);
    const show = script.getByRole('button', { name: 'Show script' });
    expect(show).toHaveFocus();
    await user.click(show);
    expect(script.getAllByText('Gravija')).toHaveLength(attacks);
  });

  it('hides the steps with a click on their condition, but not on its link', async () => {
    const script = await openScript('Diablos');
    const user = userEvent.setup();
    const [condition] = script.getAllByText(/^If the attacker used Magic/);
    await user.click(condition);
    expect(script.queryByRole('link', { name: 'Curaga' })).toBeNull();
    await user.click(condition);
    const link = script.getAllByRole('link', { name: 'Demi' })[1];
    link.addEventListener('click', (event) => event.preventDefault());
    await user.click(link);
    expect(script.getByRole('link', { name: 'Curaga' })).toBeInTheDocument();
  });

  it('is in the language of the page', async () => {
    const script = await openScript('Tomberi', 'es');
    expect(script.getAllByText('Rencor de la raza')[0]).toBeInTheDocument();
  });

  it.each([
    [{}, 'at the story point “After: Quistis talks at the secret place”'],
    [{ story: 170, spoilers: false }, 'at a story point that is still hidden'],
    [
      { story: 205, spoilers: false },
      'at the story point “After: Quistis talks at the secret place”',
    ],
  ])('has the story point of a battle, with %o', async (state, when) => {
    saveState(state);
    const script = await openScript('Granaldo');
    expect(
      script.getAllByRole('button', { name: '62' })[0],
    ).toHaveAccessibleDescription(`Battle 62 occurs on disc 1, ${when}.`);
  });

  it('has the portrait of each character', async () => {
    const script = await openScript('Esthar Soldier (Terminator)');
    const [name] = script.getAllByText('Kiros');
    expect(name.querySelector('img')).toHaveAttribute(
      'src',
      '/portraits/kiros.png',
    );
  });

  it.each([
    [{}, 'SAM08G', true],
    [{ story: 122, spoilers: false }, /^Hidden enemy/, false],
  ])(
    'has the picture of an enemy that is not hidden, with %o',
    async (state, name, hasPicture) => {
      saveState(state);
      const script = await openScript('Elite Soldier');
      const [link] = script.getAllByRole('link', { name });
      expect(link.querySelector('[aria-hidden]') !== null).toBe(hasPicture);
    },
  );

  it('has a link for a spell that is an attack of the enemy', async () => {
    const script = await openScript('Ultimecia (with Griever)');
    for (const [name, spell] of [
      ['Ultima', 'ultima'],
      ['Quake', 'quake'],
      ['Tornado', 'tornado'],
    ])
      expect(script.getAllByRole('link', { name })[0]).toHaveAttribute(
        'href',
        `/en/spells/list#${spell}`,
      );
  });

  it('stays hidden for an enemy that is a spoiler', async () => {
    saveState({ story: 65, spoilers: false });
    history.replaceState(null, '', '/en/enemies/list#hidden-1');
    renderPage('enemyList');
    expect(screen.getByText('Mug')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Script' })).toBeNull();
  });
});

describe('level of an enemy', () => {
  it.each([
    ['Ifrit', 0, 'Lv 6', /^This enemy is always at level 6\.$/],
    ['Bomb', 0, 'Lv 100', /^This is the highest level/],
    ['Ifrit', 10, 'Lv 6', /^This enemy is always at level 6\.$/],
    ['Diablos', 10, 'Lv 10', /^With the levels of your party, .* level 10\.$/],
    ['Grat', 10, 'Lv 8/12', /at level 8 or at level 12, never between them/],
    ['Geezard', 10, 'Lv 1–100', /at a random level from 1 to 100\./],
    ['Imp', 100, 'Lv 1/80/95/100', /one of these levels: 1, 80, 95, or 100\./],
  ])(
    'of %s with a party of level %i is %s',
    async (enemy, level, text, hint) => {
      saveState({
        story: enemy === 'Imp' ? 4000 : enemy === 'Grat' ? 1750 : undefined,
        ...(level && { levels: { squall: level }, fighters: ['squall'] }),
      });
      const { user } = renderPage('enemyList');
      await user.click(button(enemy));
      const tip = button(text);
      expect(tip).toHaveAccessibleDescription(hint);
      await user.click(tip);
      expect(tip).toHaveAttribute('aria-expanded', 'true');
    },
  );
});

describe('draw, mug and drop of an enemy', () => {
  it('has the icon of the type of each item', () => {
    history.replaceState(null, '', '/en/enemies/list#bite-bug');
    renderPage('enemyList');
    const panel = screen.getByRole('region', { name: 'Enemy' });
    const items = panel.querySelectorAll('a[href*="#item-"]');
    expect(items.length).toBeGreaterThan(0);
    for (const item of items)
      expect(
        item.closest('span:has(> i)')?.querySelector('i[data-icon]'),
      ).toBeInTheDocument();
  });

  const dimRows = () =>
    ['Draw', 'Mug', 'Drop'].map((name) =>
      within(screen.getByRole('heading', { name }).parentElement as HTMLElement)
        .getAllByRole('listitem')
        .map((item) => item.title === 'Out of your level range'),
    );

  it.each([
    ['without levels of the party', {}, [false, false, false]],
    [
      'with a party of level 10',
      { levels: { squall: 10 }, fighters: ['squall'] },
      [false, true, true],
    ],
  ])('has all the ranges, %s', async (_, party, expected) => {
    saveState({ story: 1750, ...party });
    const { user } = renderPage('enemyList');
    await user.click(button('Caterchipillar'));
    for (const rows of dimRows()) expect(rows).toEqual(expected);
  });
});

describe('status resistance of an enemy', () => {
  it('has a bar with the same percentage', async () => {
    const { user } = renderPage('enemyList');
    await user.click(button('Bite Bug'));
    const panel = within(screen.getByRole('region', { name: 'Enemy' }));
    const death = panel.getByText('Death').closest('li');
    expect(death).toHaveTextContent('30%');
    expect(death?.querySelector('[style*="--width: 30%"]')).not.toBeNull();
  });
});

describe('story points of an enemy', () => {
  const points = () => {
    const title = screen.getByRole('heading', { name: 'Story points' });
    return within(title.parentElement?.parentElement as HTMLElement);
  };

  it('have their disc and their name, before the script', async () => {
    const { user } = renderPage('enemyList');
    await user.click(button('Bite Bug'));
    const [period, ...others] = points().getAllByRole('listitem');
    expect(others).toEqual([]);
    expect(period).toHaveTextContent(
      'From Disc 1Start of disc 1Until Disc 4Before the last battle',
    );
    const icon = points().getByRole('button', {
      name: 'More information: Story points',
    });
    expect(icon).toHaveAccessibleDescription(/^The points of the story/);
    await user.click(icon);
    expect(icon).toHaveAttribute('aria-expanded', 'true');
    const titles = screen
      .getAllByRole('heading', { level: 4 })
      .map(({ textContent }) => textContent);
    expect(titles.slice(-3)).toEqual([
      'Story points',
      'Where it appears',
      'Script',
    ]);
  });

  it('show only the disc of the later ones without spoilers, until the user selects them', async () => {
    saveState({ story: 1750, spoilers: false });
    const { user } = renderPage('enemyList');
    await user.click(button('Elite Soldier'));
    const periods = points().getAllByRole('listitem');
    expect(periods[0]).toHaveTextContent(/^From Disc 1After: .*Disc 1After: /);
    const last = periods[periods.length - 1];
    expect(last).toHaveTextContent(
      /^From Disc 3Hidden event 6\..*Disc 3Hidden event 9\./,
    );
    await user.click(within(last).getAllByRole('button')[0]);
    expect(last).toHaveTextContent(
      /^From Disc 3After: .*Disc 3Hidden event 9\./,
    );
  });

  it('show the disc of an enemy with a hidden name', () => {
    saveState({ story: 0, spoilers: false });
    history.replaceState(null, '', '/en/enemies/list#hidden-1');
    renderPage('enemyList');
    expect(points().getAllByRole('listitem')[0]).toHaveTextContent('Disc 1');
  });
});

describe('3D model of an enemy', () => {
  const small = () =>
    screen.getByRole('button', { name: /^Show the 3D model/ });
  const lastViewer = () =>
    vi.mocked(createModelViewer).mock.results.at(-1)?.value;

  it('opens in a dialog with controls', async () => {
    const { user } = renderPage('enemyList');
    await user.click(button('Bomb'));
    await waitFor(() =>
      expect(small()).toHaveAttribute('data-status', 'ready'),
    );
    expect(lastViewer().show).toHaveBeenLastCalledWith(
      '/models/enemies/bomb.glb',
    );
    const smallViewer = lastViewer();

    await user.click(small());
    const dialog = within(screen.getByRole('dialog', { name: 'Bomb' }));
    await waitFor(() =>
      expect(dialog.getByRole('button', { name: 'Zoom in' })).toBeEnabled(),
    );
    expect(smallViewer.setPlaying).toHaveBeenLastCalledWith(false);
    const { reset, rotate, setPlaying, zoom, dispose } = lastViewer();

    await user.click(dialog.getByRole('button', { name: 'Zoom in' }));
    expect(zoom.mock.lastCall[0]).toBeLessThan(1);
    await user.keyboard('-');
    expect(zoom.mock.lastCall[0]).toBeGreaterThan(1);
    await user.click(dialog.getByRole('button', { name: 'Rotate left' }));
    expect(rotate.mock.lastCall[0]).toBeGreaterThan(0);
    await user.keyboard('{ArrowRight}');
    expect(rotate.mock.lastCall[0]).toBeLessThan(0);
    await user.click(dialog.getByRole('button', { name: 'Reset the view' }));
    expect(reset).toHaveBeenCalledOnce();
    await user.click(
      dialog.getByRole('button', { name: 'Pause the animation' }),
    );
    expect(setPlaying).toHaveBeenLastCalledWith(false);
    expect(
      dialog.getByRole('button', { name: 'Play the animation' }),
    ).toBeInTheDocument();

    await user.click(dialog.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(dispose).toHaveBeenCalledOnce();
    expect(small()).toHaveFocus();
  });

  it('gives the focus back to the details of the phone', async () => {
    useScreen(PHONE);
    const { user } = renderPage('enemyList');
    await user.click(button('Bomb'));
    await user.click(small());
    const dialog = within(screen.getByRole('dialog', { name: 'Bomb' }));
    await user.click(dialog.getByRole('button', { name: 'Close' }));
    expect(small()).toHaveFocus();
  });

  it('does not show when the browser cannot draw it', async () => {
    vi.mocked(createModelViewer).mockImplementationOnce(() => {
      throw new Error('No WebGL');
    });
    const { user } = renderPage('enemyList');
    await user.click(button('Bomb'));
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /^Show the 3D model/ }),
      ).toBeNull(),
    );
  });

  it('has a text in its place for the enemy without a model', async () => {
    const { user } = renderPage('enemyList');
    await user.click(button('Ultimecia (last form, lower part)'));
    expect(screen.getByText('This enemy has no 3D model.')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Show the 3D model/ }),
    ).toBeNull();
  });
});
