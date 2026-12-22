import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSpellSelection } from '@/context/SpellSelectionContext';
import { renderWithProviders } from '@/test/render';
import magic from '../../../data/magic.json';
import SpellFilter from './SpellFilter';

const TOTAL = Object.keys(magic).length;

function SelectionSize() {
  return <output>{useSpellSelection().size}</output>;
}

const openFilter = async () => {
  const view = renderWithProviders(
    <>
      <SpellFilter />
      <SelectionSize />
    </>,
  );
  await view.user.click(screen.getByRole('button', { name: 'Filter spells' }));
  await screen.findByRole('dialog');
  return view;
};

const selectionSize = () =>
  Number(screen.getByRole('status', { hidden: true }).textContent);

describe('SpellFilter', () => {
  it('lists each spell in alphabetical order, with Apocalypse off', async () => {
    await openFilter();
    const names = screen
      .getAllByRole('checkbox')
      .map((checkbox) => checkbox.closest('label')?.textContent ?? '');

    expect(names).toHaveLength(TOTAL);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(
      screen.getByRole('checkbox', { name: 'Apocalypse' }),
    ).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Ultima' })).toBeChecked();
  });

  it('toggles one spell', async () => {
    const { user } = await openFilter();
    await user.click(screen.getByRole('checkbox', { name: 'Ultima' }));

    expect(screen.getByRole('checkbox', { name: 'Ultima' })).not.toBeChecked();
    expect(selectionSize()).toBe(TOTAL - 2);
  });

  it('disables and selects all the spells', async () => {
    const { user } = await openFilter();

    await user.click(screen.getByRole('button', { name: 'None' }));
    expect(selectionSize()).toBe(0);

    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(selectionSize()).toBe(TOTAL);
  });

  it('closes the dialog', async () => {
    const { user } = await openFilter();
    const [closeButton] = screen
      .getAllByRole('button', { name: 'Close' })
      .filter((button) => button.textContent === 'Close');
    await user.click(closeButton);

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });
});
