import { useSignalEffect } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { Detail } from '@/state/detail';
import { usePage } from './messages-context';

/** Scrolls the table to the locked entry. A link can lock an entry that is out of view, and a new language can move it. */
export const useRevealLocked = <
  Name extends string | number,
  Element extends HTMLElement = HTMLTableSectionElement,
>({
  locked,
}: Detail<Name>) => {
  const ref = useRef<Element>(null);
  const { language } = usePage();
  const reveal = (name: Name | null) => {
    if (name === null) return;
    ref.current
      ?.querySelector(`[data-name="${name}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  };
  useSignalEffect(() => reveal(locked.value));
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new language gives a new order.
  useEffect(() => reveal(locked.peek()), [language]);
  return ref;
};
