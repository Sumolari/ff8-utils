import { act, cleanup, screen, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGES, type Page } from '@/i18n/routes';
import { LAST_POINT } from '@/logic/story';
import { STORAGE_KEY, STORY_CONFIRMED_KEY } from '@/state/browser';
import { openMention } from '@/state/mentions';
import { showSpoilers, storyPoint } from '@/state/store';
import { PAGES_WITHOUT_SPOILERS } from '@/state/story-question';
import { renderPage } from '@/test/render';

const QUESTION = 'Do you want to see all the story?';
const question = () => screen.queryByRole('dialog', { name: QUESTION });
const selector = () => screen.queryByRole('dialog', { name: 'Story point' });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const confirmed = () => localStorage.getItem(STORY_CONFIRMED_KEY);

/** jsdom has no workers, and the match solver starts them. */
const stubWorkers = () =>
  vi.stubGlobal(
    'Worker',
    class {
      postMessage() {}
      terminate() {}
      addEventListener() {}
    },
  );

beforeEach(() => localStorage.removeItem(STORY_CONFIRMED_KEY));

describe('the question of the first visit', () => {
  it('shows all the story after one answer', async () => {
    const { user } = renderPage('enemyList');
    expect(question()).toBeInTheDocument();
    expect(confirmed()).toBe('false');
    await user.click(button(/^Show all the story/));
    expect(question()).toBeNull();
    expect(selector()).toBeNull();
    expect(showSpoilers.value).toBe(true);
    expect(storyPoint.value).toBe(LAST_POINT);
    expect(confirmed()).toBe('true');
  });

  it('asks a new player for the story point, and waits for the confirmation', async () => {
    const { user } = renderPage('enemyList');
    await user.click(button(/no spoilers$/));
    expect(showSpoilers.value).toBe(false);
    expect(storyPoint.value).toBe(0);
    const dialog = within(selector() as HTMLElement);
    await user.click(dialog.getByRole('button', { name: 'Next story point' }));
    const point = storyPoint.value;
    expect(point).toBeGreaterThan(0);
    expect(selector()).toBeInTheDocument();
    expect(confirmed()).toBe('false');
    await user.click(dialog.getByRole('button', { name: 'Confirm' }));
    expect(selector()).toBeNull();
    expect(storyPoint.value).toBe(point);
    expect(showSpoilers.value).toBe(false);
    expect(confirmed()).toBe('true');
  });

  it('can go back to the question', async () => {
    const { user } = renderPage('enemyList');
    await user.click(button(/no spoilers$/));
    await user.click(button('Back'));
    await user.click(button(/^Show all the story/));
    expect(showSpoilers.value).toBe(true);
    expect(storyPoint.value).toBe(LAST_POINT);
  });

  it('stays open after a click outside', async () => {
    const { user } = renderPage('enemyList');
    await user.click(question() as HTMLElement);
    expect(question()).toBeInTheDocument();
  });

  it('does not let the search open', async () => {
    const { user } = renderPage('enemyList');
    await user.keyboard('/');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it.each([
    ['a point of a previous version', { story: 65 }, null, false],
    ['the first value of a previous version', { story: 4050 }, null, true],
    ['a point without confirmation', { story: 65 }, 'false', true],
    ['a confirmed point', { story: 4050 }, 'true', false],
  ])('with %s', (_, state, key, isOpen) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (key) localStorage.setItem(STORY_CONFIRMED_KEY, key);
    renderPage('enemyList');
    expect(question() !== null).toBe(isOpen);
  });

  it.each(PAGES)('is only on a page with spoilers: %s', (page) => {
    stubWorkers();
    renderPage(page);
    expect(question() === null).toBe(PAGES_WITHOUT_SPOILERS.includes(page));
  });

  it('appears when the user goes to a page with spoilers', async () => {
    const { user } = renderPage('spellList');
    expect(question()).toBeNull();
    expect(confirmed()).toBe('false');
    await user.click(
      screen.getAllByRole('link', { name: 'Cards list', hidden: true })[0],
    );
    expect(question()).toBeInTheDocument();
  });
});

describe('a panel with spoilers, on a page without the question', () => {
  const answer = (user: ReturnType<typeof renderPage>['user']) =>
    user.click(button(/^Show all the story/));

  it('waits for the answer after a click on a spell', async () => {
    const { user } = renderPage('spellList');
    const details = () => screen.queryByRole('heading', { name: 'Curaga' });
    await user.hover(button('Curaga'));
    expect(details()).toBeNull();
    expect(question()).toBeNull();
    await user.click(button('Curaga'));
    expect(question()).toBeInTheDocument();
    expect(details()).toBeNull();
    await answer(user);
    expect(details()).toBeInTheDocument();
  });

  it('waits for the answer after a click on an ability', async () => {
    const { user } = renderPage('abilityList');
    await user.click(button(/^F Mag-RF/));
    expect(question()).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'F Mag-RF' })).toBeNull();
    await answer(user);
    expect(
      screen.getByRole('heading', { name: 'F Mag-RF' }),
    ).toBeInTheDocument();
  });

  it.each(['Search', 'Settings'])('waits for the answer: %s', async (name) => {
    const { user } = renderPage('builder');
    const panel = () => screen.queryByRole('dialog', { name });
    await user.click(screen.getAllByRole('button', { name })[0]);
    expect(question()).toBeInTheDocument();
    expect(panel()).toBeNull();
    await answer(user);
    expect(panel()).toBeInTheDocument();
  });

  it('waits for the answer after a link to an entry', async () => {
    const { user } = renderPage('about');
    act(() => openMention({ kind: 'enemy', id: 'bomb' }, false));
    expect(screen.getAllByRole('dialog')).toEqual([question()]);
    await answer(user);
    expect(screen.getByRole('heading', { name: 'Bomb' })).toHaveFocus();
  });
});

describe('a page without the question', () => {
  const contentOf = async (page: Page, spoilers: boolean) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ spoilers, story: 0 }));
    localStorage.setItem(STORY_CONFIRMED_KEY, 'true');
    renderPage(page);
    const content = {
      text: document.body.textContent,
      hidden: document.querySelectorAll('.hidden-name').length,
    };
    await act(cleanup);
    return content;
  };

  it.each(PAGES_WITHOUT_SPOILERS)('hides no names: %s', async (page) => {
    const content = await contentOf(page, false);
    expect(content.hidden).toBe(0);
    expect(content).toEqual(await contentOf(page, true));
  });
});
