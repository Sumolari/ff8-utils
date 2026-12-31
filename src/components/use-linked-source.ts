import { useEffect, useRef } from 'preact/hooks';
import type { SpellName } from '@/models/spell';
import { linkedSource } from '@/state/store';

const canMove = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Scrolls the details of the spell to the source that the user selected in the list. */
export const useLinkedSource = <T extends HTMLElement>(spell: SpellName) => {
  const ref = useRef<T>(null);
  const link = linkedSource.value;
  // biome-ignore lint/correctness/useExhaustiveDependencies: each selection of an icon scrolls again.
  useEffect(() => {
    if (link?.spell !== spell) return;
    ref.current
      ?.querySelector(`[data-source="${link.source}"]`)
      ?.scrollIntoView({
        block: 'start',
        behavior: canMove() ? 'smooth' : 'auto',
      });
    linkedSource.value = null;
  }, [link, spell]);
  return ref;
};
