import { useEffect, useRef } from 'preact/hooks';
import { selectedSlot } from '@/state/store';

const HEADER_HEIGHT = 44;

/** Scrolls the list to the spell of the selected slot, when the list does not show it. */
export const useReveal = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  const slot = selectedSlot.value;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new slot gives a new list.
  useEffect(() => {
    const list = ref.current;
    const current = list?.querySelector('[data-current]');
    if (!list || !current) return;
    const item = current.getBoundingClientRect();
    const area = list.getBoundingClientRect();
    if (item.top < area.top + HEADER_HEIGHT || item.bottom > area.bottom)
      list.scrollTop += item.top - area.top - area.height / 2;
  }, [slot]);

  return ref;
};
