import { screen, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { STORAGE_KEY } from '@/state/browser';
import { renderPage } from '@/test/render';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const cell = (row: number, column: number) =>
  button(new RegExp(`^Row ${row}, column ${column}\\.`));
const saveState = (state: object) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
type User = ReturnType<typeof renderPage>['user'];

const put = async (user: User, name: string, row: number, column: number) => {
  await user.click(button(name));
  await user.click(cell(row, column));
};
const setRule = async (user: User, name: string) => {
  await user.click(button('Rules'));
  await user.click(screen.getByRole('checkbox', { name }));
  await user.click(button('Close'));
};
const RIVAL_CARDS = "Opponent's cards";

describe('match simulator', () => {
  it('captures a card of the opponent, and undoes it', async () => {
    const { user } = renderPage('arena');
    await user.click(button(RIVAL_CARDS));
    await put(user, 'Geezard', 1, 2);
    expect(cell(1, 2)).toHaveAccessibleName(/Geezard\. Opponent\./);
    await user.click(button('Your cards'));
    await put(user, 'Squall', 2, 2);
    expect(cell(1, 2)).toHaveAccessibleName(/Geezard\. You\./);
    expect(screen.getByText('Capture: Geezard.')).toBeInTheDocument();
    expect(screen.queryByText('Preview')).toBeNull();
    await user.click(button('Undo'));
    expect(cell(2, 2)).toHaveAccessibleName(/Empty/);
    expect(cell(1, 2)).toHaveAccessibleName(/Opponent/);
  });

  it('shows the result before the play', async () => {
    const { user } = renderPage('arena');
    await user.click(button(RIVAL_CARDS));
    await put(user, 'Geezard', 1, 2);
    await user.click(button('Your cards'));
    await user.click(button('Squall'));
    await user.hover(cell(2, 2));
    expect(screen.getByText('Capture: Geezard.')).toBeInTheDocument();
    expect(cell(1, 2)).toHaveAttribute('data-captured', 'normal');
    expect(screen.getByText('Preview')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(cell(2, 2)).toHaveAccessibleName(/Empty/);
    expect(cell(1, 2)).toHaveAccessibleName(/Opponent/);
  });

  it('applies the active rules and keeps them', async () => {
    const { user, unmount } = renderPage('arena');
    await setRule(user, 'Same');
    await user.click(button(RIVAL_CARDS));
    await put(user, 'Gayla', 2, 3);
    await put(user, 'Funguar', 3, 2);
    await user.click(button('Your cards'));
    await put(user, 'Grendel', 2, 2);
    expect(screen.getByText(/^Same: /)).toHaveTextContent('Funguar');
    unmount();
    const { user: next } = renderPage('arena');
    await next.click(button('Rules'));
    expect(screen.getByRole('checkbox', { name: 'Same' })).toBeChecked();
    await next.click(button('Close'));
    expect(cell(3, 2)).toHaveAccessibleName(/Funguar\. You\./);
  });

  it('changes the owner and the element of a cell, and removes a card', async () => {
    const { user } = renderPage('arena');
    await put(user, 'Bomb', 1, 1);
    await user.click(cell(1, 1));
    expect(
      screen.queryByRole('group', { name: 'Element of the cell' }),
    ).toBeNull();
    await user.click(button('Give to the opponent'));
    expect(cell(1, 1)).toHaveAccessibleName(/Opponent/);
    await setRule(user, 'Elemental');
    await user.click(button('Fire'));
    expect(within(cell(1, 1)).getByText('+1')).toBeInTheDocument();
    await user.click(button('Remove card'));
    expect(cell(1, 1)).toHaveAccessibleName(/Fire\. Empty/);
  });

  it('finds a card, and does not find a hidden one', async () => {
    const first = renderPage('arena');
    await first.user.type(
      screen.getByRole('searchbox', { name: 'Find a card' }),
      'geez',
    );
    expect(button('Geezard')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Funguar' })).toBeNull();
    first.unmount();
    saveState({ spoilers: false, story: 0 });
    const { user } = renderPage('arena');
    const search = screen.getByRole('searchbox', { name: 'Find a card' });
    await user.type(search, 'seifer');
    expect(
      screen.getByText('There are no cards with this name.'),
    ).toBeInTheDocument();
  });
});
