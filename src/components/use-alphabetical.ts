import { useMemo } from 'preact/hooks';
import { collatorOf } from '@/i18n/format';
import { usePage } from './messages-context';

/** The keys in the order of their names in the present language. */
export const useAlphabetical = <Key extends string | number>(
  keys: readonly Key[],
  names: Record<Key, string>,
) => {
  const { language } = usePage();
  return useMemo(
    () =>
      [...keys].sort((a, b) =>
        collatorOf(language).compare(names[a], names[b]),
      ),
    [keys, language, names],
  );
};
