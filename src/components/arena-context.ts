import { createContext } from 'preact';
import { useContext, useEffect } from 'preact/hooks';
import { type Arena, simulator } from '@/state/arena';

export const ArenaContext = createContext<Arena>(simulator);
/** The board that the components below the context show and change. */
export const useArena = () => useContext(ArenaContext);

/** The Escape key puts the held card back, and so does a change of page. */
export const useCardCancel = ({ cancelCard }: Arena) =>
  useEffect(() => {
    const onKeyDown = ({ key }: KeyboardEvent) => {
      if (key === 'Escape') cancelCard();
    };
    addEventListener('keydown', onKeyDown);
    return () => {
      removeEventListener('keydown', onKeyDown);
      cancelCard();
    };
  }, [cancelCard]);
