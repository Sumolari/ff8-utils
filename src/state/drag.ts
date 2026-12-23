import type { Target } from '@/logic/junctions';
import type { Slot } from '@/logic/slots';
import type { SpellName } from '@/models/spell';
import { cancelMove, drop, dropTarget, lift, moveOver, park } from './store';

const LONG_PRESS_MS = 320;
const FINGER_OFFSET = 44;

let suppressClick = false;

/** The browser sends a click after a drag: the elements must not use it. */
export const isClickOfDrag = () => suppressClick;

const targetAt = (x: number, y: number) => {
  const element = document.elementFromPoint(x, y)?.closest('[data-target]');
  return (element?.getAttribute('data-target') ?? null) as Target | null;
};

const moveGhost = (x: number, y: number) => {
  const ghost = document.querySelector<HTMLElement>('[data-ghost]');
  if (ghost) ghost.style.translate = `${x}px ${y}px`;
};

/**
 * Starts to follow the pointer. A mouse lifts the spell when it moves. A finger lifts it after a long
 * press or a horizontal movement, because a vertical movement scrolls the list.
 */
export const startDrag = (
  event: PointerEvent,
  spell: SpellName | undefined,
  from: Slot | null,
) => {
  suppressClick = false;
  if (!spell || event.button !== 0) return;
  const isMouse = event.pointerType === 'mouse';
  const { pointerId, clientX: startX, clientY: startY } = event;
  const controller = new AbortController();
  const { signal } = controller;
  let isLifted = false;
  let hasMoved = false;
  let x = startX;
  let y = startY;

  const updateGhost = () => moveGhost(x, y - (isMouse ? 0 : FINGER_OFFSET));
  const liftSpell = () => {
    clearTimeout(timer);
    isLifted = true;
    suppressClick = true;
    lift(spell, from);
    updateGhost();
    if (!isMouse) navigator.vibrate?.(10);
  };
  const timer = isMouse ? undefined : setTimeout(liftSpell, LONG_PRESS_MS);

  const onMove = (move: PointerEvent) => {
    if (move.pointerId !== pointerId) return;
    x = move.clientX;
    y = move.clientY;
    const deltaX = Math.abs(x - startX);
    const deltaY = Math.abs(y - startY);
    if (!isLifted) {
      if (isMouse ? deltaX + deltaY > 5 : deltaX > 10 && deltaX > deltaY)
        liftSpell();
      else if (deltaY > 10) clearTimeout(timer);
    }
    if (!isLifted) return;
    if (deltaX + deltaY > 12) hasMoved = true;
    updateGhost();
    const target = targetAt(x, y);
    if (target !== dropTarget.value) moveOver(target);
  };

  const onEnd = (end: PointerEvent) => {
    if (end.pointerId !== pointerId) return;
    clearTimeout(timer);
    controller.abort();
    if (!isLifted) return;
    setTimeout(() => {
      suppressClick = false;
    }, 60);
    if (end.type === 'pointercancel') cancelMove();
    else if (hasMoved) drop();
    else park();
  };

  addEventListener('pointermove', onMove, { signal });
  addEventListener('pointerup', onEnd, { signal });
  addEventListener('pointercancel', onEnd, { signal });
  addEventListener(
    'touchmove',
    (touch) => {
      if (isLifted) touch.preventDefault();
    },
    { signal, passive: false },
  );
};
