import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import magic from '../../data/magic.json';
import { useAllSpells } from './useAllSpells';

it('returns the name of each spell', () => {
  const { result } = renderHook(() => useAllSpells());
  expect(result.current).toEqual(Object.keys(magic));
});
