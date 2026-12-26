import type { SpellName } from '@/models/spell';
import { isObtainable, isSourceAvailable } from '@/state/store';
import { useMessages } from './messages-context';

/** Tells why a spell is dim. A spell that the player can get has no text. */
export const useGoneHint = () => {
  const { ui } = useMessages();
  return (spell: SpellName) => {
    if (isObtainable(spell)) return undefined;
    return isSourceAvailable(spell, 'card')
      ? ui.spellNeedsCards
      : ui.spellIsGone;
  };
};
