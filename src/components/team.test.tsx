import { act, screen, waitFor, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { LAST_POINT } from '@/logic/story';
import { storyPoint } from '@/state/store';
import {
  acceptOffer,
  cancelTeamDrag,
  dropTeamThing,
  kitOfMember,
  linkOfBuild,
  loadouts,
  memberTarget,
  offerHash,
  previousBuild,
  resetTeam,
  slotTarget,
  teamHeld,
  teamTarget,
} from '@/state/team';
import { renderPage } from '@/test/render';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`) as HTMLElement;
const suggest = () => button('Suggest GFs for the main team');

describe('team builder', () => {
  it('gives a GF to the selected member and takes it back', async () => {
    const { user } = renderPage('team');
    await user.click(button('Quezacotl, not junctioned'));
    expect(loadouts.value.squall?.gfs).toEqual(['quezacotl']);
    await user.click(button('Quezacotl, junctioned to Squall'));
    expect(loadouts.value.squall?.gfs).toEqual([]);
  });

  it('junctions a spell and calculates the stat with the copies', async () => {
    const { user } = renderPage('team');
    await user.click(button('Teach all abilities'));
    await user.click(suggest());
    const before = slot('str').textContent;
    await user.click(slot('str'));
    await user.click(
      within(
        document.querySelector('[data-spell="ultima"]') as HTMLElement,
      ).getByRole('button'),
    );
    expect(slot('str')).toHaveTextContent('Ultima ×100');
    const full = slot('str').textContent;
    expect(full).not.toBe(before);
    const copies = screen.getByLabelText('Copies of Ultima');
    await user.clear(copies);
    await user.type(copies, '10');
    await user.tab();
    expect(slot('str')).toHaveTextContent('Ultima ×10');
    expect(slot('str').textContent).not.toBe(full);
  });

  it('suggests the GFs for all the members only in the last battle', async () => {
    const { user } = renderPage('team');
    const name = 'Suggest GFs for all the members';
    await user.click(button(name));
    const owners = Object.values(loadouts.value).filter(
      (loadout) => loadout.gfs.length,
    );
    expect(owners).toHaveLength(6);
    storyPoint.value = LAST_POINT - 1;
    await waitFor(() =>
      expect(screen.queryByRole('button', { name })).toBeNull(),
    );
  });

  it('clears the build, and can undo it', async () => {
    const { user } = renderPage('team');
    expect(button('Clear build')).toBeDisabled();
    await user.click(suggest());
    const before = loadouts.value;
    await user.click(button('Clear build'));
    expect(loadouts.value).toEqual({});
    await user.click(button('Undo'));
    expect(loadouts.value).toEqual(before);
    expect(previousBuild.value).toBeNull();
  });

  it('empties a slot that has a spell', async () => {
    const { user } = renderPage('team');
    await user.click(button('Teach all abilities'));
    await user.click(suggest());
    const before = slot('str').textContent;
    await user.click(slot('str'));
    await user.click(
      within(
        document.querySelector('[data-spell="ultima"]') as HTMLElement,
      ).getByRole('button'),
    );
    await user.click(slot('str'));
    expect(slot('str').textContent).toBe(before);
    expect(loadouts.value.squall?.stock).toEqual({ ultima: 100 });
  });

  it('shows the changes of a spell and of an ability before the drop', async () => {
    const { user } = renderPage('team');
    await user.click(button('Teach all abilities'));
    await user.click(suggest());
    const before = slot('str').textContent;
    act(() => {
      teamHeld.value = { kind: 'spell', name: 'ultima' };
      teamTarget.value = slotTarget('str');
    });
    expect(slot('str')).toHaveAttribute('data-direction', 'up');
    expect(slot('str')).toHaveTextContent('Ultima ×100');
    expect(slot('vit')).not.toHaveAttribute('data-preview');
    expect(loadouts.value.squall?.junctions).toEqual({});
    act(cancelTeamDrag);
    expect(slot('str').textContent).toBe(before);

    const [boost] = kitOfMember('squall').equipped.available;
    act(() => {
      teamHeld.value = { kind: 'ability', id: boost };
      teamTarget.value = memberTarget('squall');
    });
    expect(document.querySelectorAll('[data-direction="up"]')).toHaveLength(1);
    act(dropTeamThing);
    expect(loadouts.value.squall?.equipped[0]).toBe(boost);
  });

  it('equips commands and passive abilities, and removes them', async () => {
    const { user } = renderPage('team');
    const ability = (id: number) =>
      document.querySelector(`[data-ability="${id}"]`) as HTMLElement;
    await user.click(button('Quezacotl, not junctioned'));
    await user.click(button('Battle command 2: Empty'));
    await user.click(ability(20));
    expect(button('Battle command 2: Magic')).toBeInTheDocument();
    await user.click(ability(22));
    await user.click(ability(23));
    expect(loadouts.value.squall?.commands).toEqual([22, 20, 23]);
    expect(ability(21)).toHaveAttribute('aria-disabled', 'true');
    await user.click(button('Battle command 2: Magic'));
    expect(loadouts.value.squall?.commands).toEqual([22, 0, 23]);
    await user.click(ability(23));
    expect(loadouts.value.squall?.commands).toEqual([22, 0, 0]);
    await user.click(button('Show spells'));
    expect(screen.getByLabelText('Search for a spell')).toBeInTheDocument();
  });

  it('selects the abilities of a GF', async () => {
    const { user } = renderPage('team');
    await user.click(button(/^Abilities of Quezacotl/));
    const dialog = screen.getByRole('dialog', { name: 'Quezacotl' });
    await user.click(within(dialog).getByRole('button', { name: 'None' }));
    expect(button(/^Abilities of Quezacotl: 0\//)).toBeInTheDocument();
    await user.click(within(dialog).getByLabelText('I have this GF'));
    expect(button(/^Quezacotl.*You do not have it/)).toBeDisabled();
  });

  it('finds the abilities that an item teaches and teaches several', async () => {
    const { user } = renderPage('team');
    await user.click(button(/^Abilities of Quezacotl/));
    await user.click(button('Add abilities'));
    const search = screen.getByRole('combobox');
    const options = () => screen.queryAllByRole('option');
    const count = options().length;
    // Quezacotl learns this ability without an item.
    expect(screen.queryByRole('option', { name: /^Card/ })).toBeNull();

    await user.type(search, 'rosetta');
    expect(options()).toHaveLength(1);
    expect(options()[0]).toHaveTextContent('Abilityx4');
    await user.keyboard('{Enter}');
    expect(options()[0]).toHaveAttribute('aria-selected', 'true');

    await user.clear(search);
    expect(options()).toHaveLength(count);
    await user.click(screen.getByRole('option', { name: /^Auto-Haste/ }));
    expect(search).toHaveFocus();
    await user.type(search, 'zzz');
    expect(options()).toHaveLength(0);
    await user.click(
      within(
        screen.getByRole('dialog', { name: 'Other abilities, from items' }),
      ).getByRole('button', { name: 'Close' }),
    );
    const editor = screen.getByRole('dialog', { name: 'Quezacotl' });
    expect(within(editor).getByLabelText('Auto-Haste')).toBeChecked();
  });

  it('selects a weapon and dims those that come later in the story', async () => {
    storyPoint.value = 0;
    const { user } = renderPage('team');
    await user.click(button('Weapon: Revolver'));
    const dialog = screen.getByRole('dialog', { name: 'Weapons of Squall' });
    const weapon = (name: RegExp) =>
      within(dialog).getByRole('button', { name });
    expect(weapon(/^Revolver/)).toHaveAttribute('aria-pressed', 'true');
    expect(weapon(/^Revolver/)).not.toHaveAttribute('data-dim');
    expect(weapon(/^Lion Heart/)).toHaveAttribute('data-dim');
    await user.click(weapon(/^Lion Heart/));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('Weapon: Lion Heart')).toBeInTheDocument();
  });

  it('dims the abilities whose item comes later in the story', async () => {
    storyPoint.value = 0;
    const { user } = renderPage('team');
    await user.click(button(/^Abilities of Quezacotl/));
    await user.click(button('Add abilities'));
    for (const option of screen.getAllByRole('option'))
      expect(option.hasAttribute('data-dim')).toBe(
        !option.textContent?.includes('Available now'),
      );
    expect(document.querySelector('[role="option"][data-dim]')).not.toBeNull();
  });

  it('asks before a link replaces the build', async () => {
    const { user } = renderPage('team');
    await user.click(suggest());
    const before = loadouts.value;
    const hash = new URL(linkOfBuild('http://localhost/')).hash.slice(1);
    resetTeam();
    offerHash(hash);
    expect(loadouts.value).toEqual({});
    await user.click(
      await screen.findByRole('button', { name: 'Use this build' }),
    );
    expect(Object.keys(loadouts.value).sort()).toEqual(
      Object.keys(before).sort(),
    );
    expect(loadouts.value.squall?.gfs.toSorted()).toEqual(
      before.squall?.gfs.toSorted(),
    );
  });

  it('opens a file and explains a file that it cannot read', async () => {
    const { user } = renderPage('team');
    await user.upload(
      screen.getByLabelText('Open file', { selector: 'input' }),
      new File(['x'], 'team.json', { type: 'application/json' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'cannot read this build',
    );
    acceptOffer();
    expect(loadouts.value).toEqual({});
  });
});
