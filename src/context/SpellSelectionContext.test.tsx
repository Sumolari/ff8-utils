import type { SortDescriptor } from '@nextui-org/react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { SpellName } from '@/models/spell';
import magic from '../../data/magic.json';
import {
  SpellSelectionProvider,
  useDisableAllSpells,
  useMaxStatValueForSpellSelection,
  useSelectAllSpells,
  useSortedSpellSelection,
  useSpellSelection,
  useToggleSpell,
} from './SpellSelectionContext';

const ALL_SPELLS = Object.keys(magic) as SpellName[];

const renderSelection = () =>
  renderHook(
    () => ({
      selection: useSpellSelection(),
      maxStats: useMaxStatValueForSpellSelection(),
      toggle: useToggleSpell(),
      selectAll: useSelectAllSpells(),
      disableAll: useDisableAllSpells(),
    }),
    { wrapper: SpellSelectionProvider },
  ).result;

const renderSorted = (
  sortDescriptor: SortDescriptor,
  disallowedSpells = new Set<SpellName>(),
  t = (key: string) => key,
) =>
  renderHook(
    () => useSortedSpellSelection({ disallowedSpells, sortDescriptor, t }),
    { wrapper: SpellSelectionProvider },
  ).result.current.map(({ name }) => name);

describe('spell selection', () => {
  it('starts with each spell except Apocalypse', () => {
    const result = renderSelection();
    expect(result.current.selection).toEqual(
      new Set(ALL_SPELLS.filter((spell) => spell !== 'apocalypse')),
    );
  });

  it('toggles one spell off and on', () => {
    const result = renderSelection();

    act(() => result.current.toggle('ultima'));
    expect(result.current.selection.has('ultima')).toBe(false);
    expect(result.current.selection.size).toBe(ALL_SPELLS.length - 2);

    act(() => result.current.toggle('ultima'));
    expect(result.current.selection.has('ultima')).toBe(true);
  });

  it('disables and selects all the spells', () => {
    const result = renderSelection();

    act(() => result.current.disableAll());
    expect(result.current.selection.size).toBe(0);

    act(() => result.current.selectAll());
    expect(result.current.selection).toEqual(new Set(ALL_SPELLS));
  });

  it('is empty and ignores actions without a provider', () => {
    const { result } = renderHook(() => ({
      selection: useSpellSelection(),
      toggle: useToggleSpell(),
    }));

    act(() => result.current.toggle('ultima'));
    expect(result.current.selection.size).toBe(0);
  });
});

describe('useMaxStatValueForSpellSelection', () => {
  it('returns the maximum of base stats and of elemental and status averages', () => {
    const result = renderSelection();

    act(() => result.current.disableAll());
    act(() => result.current.toggle('flare'));
    act(() => result.current.toggle('shell'));

    expect(result.current.maxStats).toMatchObject({
      hp: Math.max(magic.flare.hp, magic.shell.hp),
      str: Math.max(magic.flare.str, magic.shell.str),
      elemDef: 80,
      elemAtk: 0,
    });
  });

  it('returns zero for each stat when no spell is selected', () => {
    const result = renderSelection();
    act(() => result.current.disableAll());
    expect(new Set(Object.values(result.current.maxStats))).toEqual(
      new Set([0]),
    );
  });
});

describe('useSortedSpellSelection', () => {
  it('sorts by a base stat in both directions', () => {
    const descending = renderSorted({ column: 'hp', direction: 'descending' });
    expect(descending.slice(0, 3)).toEqual(['ultima', 'full', 'meteor']);

    const ascending = renderSorted({ column: 'hp', direction: 'ascending' });
    expect(ascending.slice(-3)).toEqual(['meteor', 'full', 'ultima']);
  });

  it('sorts elemental and status stats by the total of their values', () => {
    const elemental = renderSorted({
      column: 'elemDef',
      direction: 'descending',
    });
    expect(elemental.slice(0, 3)).toEqual(['ultima', 'full', 'meteor']);

    const status = renderSorted({ column: 'stAtk', direction: 'descending' });
    expect(status[0]).toBe('pain');
  });

  it('sorts by the translated name for other columns', () => {
    const t = (key: string) =>
      key === 'Spells.water' ? 'AAA' : key.replace('Spells.', '');

    expect(
      renderSorted(
        { column: 'spell', direction: 'ascending' },
        new Set(),
        t,
      )[0],
    ).toBe('water');
    expect(
      renderSorted(
        { column: 'spell', direction: 'descending' },
        new Set(),
        t,
      ).at(-1),
    ).toBe('water');
  });

  it('excludes disallowed and unselected spells', () => {
    const names = renderSorted(
      { column: 'hp', direction: 'descending' },
      new Set<SpellName>(['ultima']),
    );
    expect(names).not.toContain('ultima');
    expect(names).not.toContain('apocalypse');
    expect(names).toHaveLength(ALL_SPELLS.length - 2);
  });
});
