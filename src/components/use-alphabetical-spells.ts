import { useMemo } from 'preact/hooks';
import { ALL_SPELLS } from '@/logic/spells';
import { usePage } from './messages-context';

export const useAlphabeticalSpells = () => {
  const { language, messages } = usePage();
  const { spells } = messages;
  return useMemo(
    () =>
      [...ALL_SPELLS].sort((a, b) =>
        spells[a].localeCompare(spells[b], language),
      ),
    [language, spells],
  );
};
