import type { PlacedCard } from '@/logic/arena';
import type { Target } from '@/logic/junctions';
import type { Slot } from '@/logic/slots';
import type { SpellName } from '@/models/spell';
import type { Arena } from './arena';
import { cancelMove, drop, lift, moveOver, park } from './store';
import {
  cancelTeamDrag,
  dropTeamThing,
  type TeamThing,
  teamHeld,
  teamTarget,
} from './team';

const LONG_PRESS_MS = 320;
const FINGER_OFFSET = 44;

let suppressClick = false;

/** The browser sends a click after a drag: the elements must not use it. */
export const isClickOfDrag = () => suppressClick;

const targetAt = (area: ParentNode, x: number, y: number) => {
  const element = document.elementFromPoint(x, y)?.closest('[data-target]');
  if (!element || !area.contains(element)) return null;
  return element.getAttribute('data-target');
};

const moveGhost = (area: ParentNode, x: number, y: number) => {
  const ghost = area.querySelector<HTMLElement>('[data-ghost]');
  if (ghost) ghost.style.translate = `${x}px ${y}px`;
};

interface Drag {
  lift: () => void;
  moveOver: (target: string | null) => void;
  drop: () => void;
  /** The thing did not move after a long press. */
  park: () => void;
  cancel: () => void;
}

/**
 * Starts to follow the pointer. A mouse lifts the thing when it moves. A finger lifts it after a long
 * press or a movement across the list, because a movement along the list scrolls it. A thing that does
 * not scroll anything (`touch-action: none`) moves immediately.
 */
const followPointer = (event: PointerEvent, drag: Drag) => {
  if (event.button !== 0) return;
  const isMouse = event.pointerType === 'mouse';
  const source = event.currentTarget as Element;
  const area = source.closest('[data-arena]') ?? document;
  const { touchAction } = getComputedStyle(source);
  const isListHorizontal = touchAction === 'pan-x';
  const isFree = isMouse || touchAction === 'none';
  const { pointerId, clientX: startX, clientY: startY } = event;
  const controller = new AbortController();
  const { signal } = controller;
  let isLifted = false;
  let hasMoved = false;
  let lastTarget: string | null = null;
  let x = startX;
  let y = startY;

  const updateGhost = () =>
    moveGhost(area, x, y - (isMouse ? 0 : FINGER_OFFSET));
  const lift = () => {
    clearTimeout(timer);
    isLifted = true;
    suppressClick = true;
    drag.lift();
    updateGhost();
    if (!isMouse) navigator.vibrate?.(10);
  };
  const timer = isMouse ? undefined : setTimeout(lift, LONG_PRESS_MS);

  const onMove = (move: PointerEvent) => {
    if (move.pointerId !== pointerId) return;
    x = move.clientX;
    y = move.clientY;
    const deltaX = Math.abs(x - startX);
    const deltaY = Math.abs(y - startY);
    if (!isLifted) {
      const [along, across] = isListHorizontal
        ? [deltaX, deltaY]
        : [deltaY, deltaX];
      if (isFree ? along + across > 5 : across > 10 && across > along) lift();
      else if (along > 10) clearTimeout(timer);
    }
    if (!isLifted) return;
    if (deltaX + deltaY > 12) hasMoved = true;
    updateGhost();
    const target = targetAt(area, x, y);
    if (target === lastTarget) return;
    lastTarget = target;
    drag.moveOver(target);
  };

  const onEnd = (end: PointerEvent) => {
    if (end.pointerId !== pointerId) return;
    clearTimeout(timer);
    controller.abort();
    if (!isLifted) return;
    setTimeout(() => {
      suppressClick = false;
    }, 60);
    if (end.type === 'pointercancel') drag.cancel();
    else if (hasMoved) drag.drop();
    else drag.park();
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

export const startDrag = (
  event: PointerEvent,
  spell: SpellName | undefined,
  from: Slot | null,
) => {
  suppressClick = false;
  if (!spell) return;
  followPointer(event, {
    lift: () => lift(spell, from),
    moveOver: (target) => moveOver(target as Target | null),
    drop,
    park,
    cancel: cancelMove,
  });
};

/** The cells of the board have their number as the target. */
export const startCardDrag = (
  arena: Arena,
  event: PointerEvent,
  card: PlacedCard | undefined,
  from: number | null,
  slot?: string,
) => {
  suppressClick = false;
  if (!card) return;
  followPointer(event, {
    lift: () => arena.liftCard({ ...card, from, slot }),
    moveOver: (target) => {
      arena.cardTarget.value =
        target !== null && /^\d$/.test(target) ? Number(target) : target;
    },
    drop: arena.dropCard,
    park: arena.parkCard,
    cancel: arena.cancelCard,
  });
};

export const startTeamDrag = (event: PointerEvent, thing?: TeamThing) => {
  suppressClick = false;
  if (!thing) return;
  followPointer(event, {
    lift: () => {
      teamHeld.value = thing;
    },
    moveOver: (target) => {
      teamTarget.value = target;
    },
    drop: dropTeamThing,
    park: cancelTeamDrag,
    cancel: cancelTeamDrag,
  });
};
