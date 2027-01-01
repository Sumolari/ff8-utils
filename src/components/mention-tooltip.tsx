import { createPortal, type RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Mention } from '@/logic/mentions';
import { storyQuestionOpen } from '@/state/store';
import { mentionOfLink } from './mention-link';
import { MentionPreview } from './mention-preview';
import styles from './mention-tooltip.module.css';

/** The time that the pointer stays on a link before its tooltip appears, in milliseconds. */
const DELAY = 600;
/** The time that the pointer has to go from the link to the tooltip, in milliseconds. */
const TIME_TO_REACH = 250;
/** The distance to the link and to the edges of the window, in pixels. */
const GAP = 8;

interface Pointed {
  link: HTMLAnchorElement;
  mention: Mention;
}

const linkAt = ({ pointerType, target }: PointerEvent) =>
  pointerType === 'mouse' && target instanceof Element
    ? target.closest('a')
    : null;

/** The link under the pointer, after the delay. It stays while the pointer is on its tooltip. */
const usePointed = (tooltip: RefObject<HTMLElement | null>) => {
  const [pointed, setPointed] = useState<Pointed | null>(null);
  useEffect(() => {
    let current: HTMLAnchorElement | null = null;
    let shown: HTMLAnchorElement | null = null;
    let showTimer: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const show = (next: Pointed | null) => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
      shown = next?.link ?? null;
      setPointed(next);
    };
    const point = (link: HTMLAnchorElement | null) => {
      if (link === current) return;
      current = link;
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
      if (link && link === shown) return;
      if (shown) hideTimer = setTimeout(() => show(null), TIME_TO_REACH);
      const mention = link && mentionOfLink(link);
      if (!mention) return;
      showTimer = setTimeout(() => {
        if (link.isConnected) show({ link, mention });
      }, DELAY);
    };
    const isInTooltip = ({ target }: Event) =>
      target instanceof Node && Boolean(tooltip.current?.contains(target));
    /** The link stays the same, so its tooltip does not come back before the pointer leaves it. */
    const hide = (event: Event) => {
      if (!isInTooltip(event)) show(null);
    };
    /** After a scroll, the next movement on the same link shows its tooltip again. */
    const onScroll = (event: Event) => {
      if (isInTooltip(event)) return;
      show(null);
      current = null;
    };
    const onPointerMove = (event: PointerEvent) =>
      point(isInTooltip(event) ? shown : linkAt(event));
    const onPointerLeave = () => point(null);
    const root = document.documentElement;
    const options = { capture: true, passive: true };
    const hidingEvents = ['pointerdown', 'keydown', 'popstate'];
    document.addEventListener('pointermove', onPointerMove);
    addEventListener('scroll', onScroll, options);
    root.addEventListener('pointerleave', onPointerLeave);
    for (const name of hidingEvents) addEventListener(name, hide, options);
    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
      document.removeEventListener('pointermove', onPointerMove);
      removeEventListener('scroll', onScroll, options);
      root.removeEventListener('pointerleave', onPointerLeave);
      for (const name of hidingEvents) removeEventListener(name, hide, options);
    };
  }, [tooltip]);
  return pointed;
};

/** Below the link, or above it if there is no space. */
const placeNextTo = (link: Element, tooltip: HTMLElement) => {
  const { bottom, left, top } = link.getBoundingClientRect();
  const { offsetHeight: height, offsetWidth: width } = tooltip;
  const { clientHeight, clientWidth } = document.documentElement;
  const below = bottom + GAP;
  const y = below + height + GAP <= clientHeight ? below : top - GAP - height;
  const x = Math.min(left, clientWidth - width - GAP);
  tooltip.style.left = `${Math.max(GAP, x)}px`;
  tooltip.style.top = `${Math.max(GAP, y)}px`;
};

/** A preview of the entry of the link under the pointer. A click on the link gives all of it, so it is only for the eyes. */
export function MentionTooltip() {
  const tooltip = useRef<HTMLDivElement>(null);
  const pointed = usePointed(tooltip);
  useLayoutEffect(() => {
    if (!pointed || !tooltip.current) return;
    // A popover is above the dialogs.
    tooltip.current.showPopover?.();
    placeNextTo(pointed.link, tooltip.current);
  }, [pointed]);
  if (!pointed || storyQuestionOpen.value) return null;
  return createPortal(
    <div
      ref={tooltip}
      popover="manual"
      aria-hidden="true"
      class={styles.tooltip}
    >
      <MentionPreview mention={pointed.mention} />
    </div>,
    // The page behind a dialog does not get the pointer.
    pointed.link.closest('dialog') ?? document.body,
  );
}
