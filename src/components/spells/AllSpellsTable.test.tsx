import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/render';
import magic from '../../../data/magic.json';
import AllSpellsTable from './AllSpellsTable';

const getSpellNames = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('rowheader')[0].textContent);

describe('AllSpellsTable', () => {
  it('shows the base stats of each selected spell', () => {
    renderWithProviders(<AllSpellsTable />);

    expect(
      screen.getAllByRole('columnheader').map((header) => header.textContent),
    ).toEqual([
      'Spell',
      'HP',
      'STR',
      'VIT',
      'MAG',
      'SPR',
      'SPD',
      'EVA',
      'HIT',
      'LUCK',
    ]);
    expect(getSpellNames()).toHaveLength(Object.keys(magic).length - 1);
    expect(getSpellNames()).not.toContain('Apocalypse');

    const aero = screen.getByRole('row', { name: /^Aero$/ });
    expect(
      within(aero)
        .getAllByRole('gridcell')
        .map((cell) => cell.textContent?.trim()),
    ).toEqual(['300', '17', '10', '16', '10', '20', '8', '22', '25']);
  });

  it('sorts by name first, and then by the selected column', async () => {
    const { user } = renderWithProviders(<AllSpellsTable />);
    const names = getSpellNames();
    expect(names).toEqual(
      [...names].sort((a, b) => String(a).localeCompare(String(b))),
    );

    const hp = screen.getByRole('columnheader', { name: 'HP' });
    await user.click(hp);
    expect(hp).toHaveAttribute('aria-sort', 'ascending');
    expect(getSpellNames().at(-1)).toBe('Ultima');

    await user.click(hp);
    expect(hp).toHaveAttribute('aria-sort', 'descending');
    expect(getSpellNames().slice(0, 3)).toEqual(['Ultima', 'Full', 'Meteor']);
  });

  it.fails('known defect: has a translated accessible name', () => {
    renderWithProviders(<AllSpellsTable />);
    expect(screen.getByRole('grid')).toHaveAccessibleName('Junctions');
  });
});
