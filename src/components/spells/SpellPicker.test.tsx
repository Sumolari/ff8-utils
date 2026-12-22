import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SpellName } from '@/models/spell';
import { BaseStat, ElementalStat, type Stat } from '@/models/stat';
import { renderWithProviders } from '@/test/render';
import SpellPicker from './SpellPicker';

const openPicker = async ({
  stat = BaseStat.hp,
  selectedSpell = null,
  disallowedSpells = new Set(),
}: {
  stat?: Stat;
  selectedSpell?: SpellName | null;
  disallowedSpells?: Set<SpellName>;
} = {}) => {
  const junctionSpell = vi.fn();
  const removeJunction = vi.fn();
  const { user } = renderWithProviders(
    <SpellPicker
      disallowedSpells={disallowedSpells}
      junctionSpell={junctionSpell}
      removeJunction={removeJunction}
      selectedSpell={selectedSpell}
      stat={stat}
    />,
  );
  await user.click(screen.getByRole('button'));
  const dialog = await screen.findByRole('dialog');
  return { user, dialog, junctionSpell, removeJunction };
};

const expectDialogToClose = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

describe('SpellPicker', () => {
  it('junctions the selected spell and closes', async () => {
    const { user, dialog, junctionSpell } = await openPicker();

    const [bestSpell] = within(dialog).getAllByRole('button', {
      name: 'Pick spell',
    });
    await user.click(bestSpell);

    expect(junctionSpell).toHaveBeenCalledExactlyOnceWith('ultima');
    await expectDialogToClose();
  });

  it('excludes the disallowed spells', async () => {
    const { dialog } = await openPicker({
      disallowedSpells: new Set<SpellName>(['ultima']),
    });
    expect(within(dialog).queryByText('Ultima')).not.toBeInTheDocument();
    expect(within(dialog).getByText('Full')).toBeInTheDocument();
  });

  it('shows only the spells that can be junctioned to the stat', async () => {
    const { dialog } = await openPicker({ stat: ElementalStat.atk });
    expect(
      within(dialog).getAllByRole('button', { name: 'Pick spell' }),
    ).toHaveLength(15);
    expect(within(dialog).queryByText('Ultima')).not.toBeInTheDocument();
  });

  it('removes the junction only when a spell is selected', async () => {
    const { user, dialog, removeJunction } = await openPicker({
      selectedSpell: 'ultima',
    });
    await user.click(
      within(dialog).getByRole('button', { name: 'Remove junction' }),
    );

    expect(removeJunction).toHaveBeenCalledOnce();
    await expectDialogToClose();
    expect(screen.getByRole('button', { name: 'Ultima' })).toBeInTheDocument();
  });

  it('does not offer to remove an empty junction', async () => {
    const { dialog } = await openPicker();
    expect(
      within(dialog).queryByRole('button', { name: 'Remove junction' }),
    ).not.toBeInTheDocument();
  });
});
