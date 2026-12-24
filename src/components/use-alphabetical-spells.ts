import { ALL_SPELLS } from '@/logic/spells';
import { useMessages } from './messages-context';
import { useAlphabetical } from './use-alphabetical';

export const useAlphabeticalSpells = () =>
  useAlphabetical(ALL_SPELLS, useMessages().spells);
