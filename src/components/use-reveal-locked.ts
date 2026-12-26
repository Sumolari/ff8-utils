import { useSignalEffect } from '@preact/signals';
import { useRef } from 'preact/hooks';
import type { Detail } from '@/state/detail';

/** Scrolls the table to the locked entry, because a link can lock an entry that is out of view. */
export const useRevealLocked = <
  Name extends string | number,
  Element extends HTMLElement = HTMLTableSectionElement,
>({
  locked,
}: Detail<Name>) => {
  const ref = useRef<Element>(null);
  useSignalEffect(() => {
    if (locked.value === null) return;
    ref.current
      ?.querySelector(`[data-name="${locked.value}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  });
  return ref;
};
