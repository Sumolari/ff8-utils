import type { SpellName } from '@/models/spell';
import { isObtainable, needsSources } from '@/state/store';
import { useMessages } from './messages-context';

/** Tells why a spell is dim. A spell that the player can get has no text. */
export const useGoneHint = () => {
  const { ui } = useMessages();
  return (spell: SpellName) => {
    if (isObtainable(spell)) return undefined;
    return needsSources(spell) ? ui.spellNeedsSources : ui.spellIsGone;
  };
};
