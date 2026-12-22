import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { SpellName } from '@/models/spell';
import { BaseStat, StatusStat } from '@/models/stat';
import { renderWithProviders } from '@/test/render';
import BestSpellsTables from './BestSpellsTables';

const getRows = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.textContent);

describe('BestSpellsTables', () => {
  it('shows one table for each stat, with the best spell first', () => {
    renderWithProviders(
      <BestSpellsTables
        disallowedSpells={new Set()}
        stats={[BaseStat.hp, BaseStat.str]}
      />,
    );

    const [hp, str, ...others] = screen.getAllByRole('grid');
    expect(others).toHaveLength(0);
    expect(within(hp).getByRole('columnheader')).toHaveTextContent('HP');
    expect(getRows(hp)[0]).toBe('Ultima 6000');
    expect(within(str).getByRole('columnheader')).toHaveTextContent('STR');
    expect(getRows(str)[0]).toBe('Ultima 100');
  });

  it('shows only the spells that can be junctioned to a status stat', () => {
    renderWithProviders(
      <BestSpellsTables
        disallowedSpells={new Set()}
        stats={[StatusStat.atk]}
      />,
    );

    const rows = getRows(screen.getByRole('grid'));
    expect(rows).toHaveLength(12);
    expect(rows[0]).toMatch(/^Pain 100/);
  });

  it('excludes the disallowed spells', () => {
    renderWithProviders(
      <BestSpellsTables
        disallowedSpells={new Set<SpellName>(['ultima'])}
        stats={[BaseStat.hp]}
      />,
    );

    expect(getRows(screen.getByRole('grid'))[0]).toBe('Full 4800');
  });

  it('shows the trailing node for each spell', () => {
    renderWithProviders(
      <BestSpellsTables
        disallowedSpells={new Set()}
        getTrailingNode={({ spell, columnKey }) => (
          <span>{`${columnKey}:${spell}`}</span>
        )}
        stats={[BaseStat.hp]}
      />,
    );

    expect(screen.getByText('hp:ultima')).toBeInTheDocument();
  });

  it('names each table after its stat', () => {
    renderWithProviders(
      <BestSpellsTables disallowedSpells={new Set()} stats={[BaseStat.str]} />,
    );
    expect(screen.getByRole('grid')).toHaveAccessibleName(
      'Best junction: Strength',
    );
  });
});
