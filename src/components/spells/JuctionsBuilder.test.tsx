import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useToggleSpell } from '@/context/SpellSelectionContext';
import { renderWithProviders } from '@/test/render';
import JunctionsBuilder from './JuctionsBuilder';

const closestWithButton = (element: HTMLElement) => {
  let current = element;
  while (!current.querySelector('button') && current.parentElement) {
    current = current.parentElement;
  }
  return within(current);
};

const getSlot = (label: string, index = 0) =>
  closestWithButton(screen.getAllByText(label)[index]);

const getDefense = (label: string) =>
  screen
    .getByText(label, { selector: 'span' })
    .parentElement?.textContent?.replace(label, '')
    .trim();

const junction = async (
  user: UserEvent,
  { slot, index, spell }: { slot: string; index?: number; spell: string },
) => {
  await user.click(
    getSlot(slot, index).getByRole('button', { name: 'Pick spell' }),
  );
  const dialog = await screen.findByRole('dialog');
  await user.click(
    closestWithButton(within(dialog).getByText(spell)).getByRole('button'),
  );
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
};

function DisableUltima() {
  const toggle = useToggleSpell();
  return (
    <button type="button" onClick={() => toggle('ultima')}>
      Disable Ultima
    </button>
  );
}

describe('JunctionsBuilder', () => {
  it('starts with 19 empty slots and no defense', () => {
    renderWithProviders(<JunctionsBuilder />);

    expect(screen.getAllByRole('button', { name: 'Pick spell' })).toHaveLength(
      19,
    );
    expect(screen.getAllByText('0%')).toHaveLength(21);
  });

  it('junctions and releases a spell', async () => {
    const { user } = renderWithProviders(<JunctionsBuilder />);

    await junction(user, { slot: 'HP', spell: 'Ultima' });
    expect(getSlot('HP').getByText(/6000/)).toBeInTheDocument();

    await user.click(getSlot('HP').getByRole('button', { name: 'Release' }));
    expect(
      getSlot('HP').getByRole('button', { name: 'Pick spell' }),
    ).toBeInTheDocument();
  });

  it('does not offer a spell that is junctioned to a different slot', async () => {
    const { user } = renderWithProviders(<JunctionsBuilder />);
    await junction(user, { slot: 'HP', spell: 'Ultima' });

    await user.click(
      getSlot('STR').getByRole('button', { name: 'Pick spell' }),
    );
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).queryByText('Ultima')).not.toBeInTheDocument();
    expect(within(dialog).getByText('Meteor')).toBeInTheDocument();
  });

  it('adds the elemental defense, and shows absorption above 100%', async () => {
    const { user } = renderWithProviders(<JunctionsBuilder />);

    await junction(user, { slot: 'Elem D', index: 0, spell: 'Shell' });
    expect(getDefense('Holy')).toBe('20%');

    await junction(user, { slot: 'Elem D', index: 1, spell: 'Firaga' });
    expect(getDefense('Earth')).toBe('20%');
    expect(screen.getByText('70%')).toBeInTheDocument();
  });

  it('adds the status defense, and shows immunity from 100%', async () => {
    const { user } = renderWithProviders(<JunctionsBuilder />);

    await junction(user, { slot: 'St D', index: 0, spell: 'Reflect' });
    expect(getDefense('Petrify')).toBe('25%');

    await junction(user, { slot: 'St D', index: 1, spell: 'Break' });
    expect(getDefense('Petrify')).toBe('Immune');
    expect(getDefense('Sleep')).toBe('25%');
  });

  it('releases a spell when the filter disables it', async () => {
    const { user } = renderWithProviders(
      <>
        <DisableUltima />
        <JunctionsBuilder />
      </>,
    );
    await junction(user, { slot: 'HP', spell: 'Ultima' });

    await user.click(screen.getByRole('button', { name: 'Disable Ultima' }));

    expect(
      getSlot('HP').getByRole('button', { name: 'Pick spell' }),
    ).toBeInTheDocument();
  });
});
