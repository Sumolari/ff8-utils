import {
  type ReadonlySignal,
  type Signal,
  useSignal,
  useSignalEffect,
} from '@preact/signals';
import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import type { Position } from '@/logic/draw-points';
import {
  fitScale,
  groundAt,
  type Lens,
  type Limits,
  lensOf,
  limited,
  pointAt,
  type View,
  zoomed,
} from '@/logic/view';

const CLICK_DISTANCE = 5;
const WHEEL_SPEED = 0.002;
const KEY_DISTANCE = 80;
export const ZOOM_STEP = 1.4;

export interface PanZoomOptions {
  image: Position;
  /** The largest number of pixels of the screen for a pixel of the image. */
  largest: number | (() => number);
  firstView: (limits: Limits) => View;
  /** The volume of a map with a 3D model, from 0 to 1. */
  depth?: ReadonlySignal<number>;
  heightAt?: (point: Position) => number;
  /** The middle of the part of the frame that nothing covers. The buttons and the keys zoom there. */
  middle?: (frame: HTMLElement) => Position;
  /** The frame is a part of a page that moves: the wheel and one finger move the page. */
  isInPage?: boolean;
}
export interface PanZoom {
  frame: RefObject<HTMLDivElement | null>;
  /** Without it, the frame has no size, and the styles show all the image. */
  view: Signal<View | null>;
  size: Signal<Position>;
  limits: () => Limits;
  /** The camera for the present view. */
  lens: () => Lens;
  setView: (view: View) => void;
  zoom: (factor: number) => void;
  /** The position in the image of an event of the pointer. */
  positionOf: (event: MouseEvent) => Position;
}

const FULL_ZOOM = 1.001;
export const isSmallest = ({ view, limits }: PanZoom) =>
  !view.value || view.value.scale <= fitScale(limits()) * FULL_ZOOM;
export const isLargest = ({ view, limits }: PanZoom) =>
  !!view.value &&
  view.value.scale * FULL_ZOOM >=
    Math.max(limits().largest, fitScale(limits()));

/** The user moves the image of a frame with the pointer, two fingers, the wheel or the keys. */
export const usePanZoom = ({
  image,
  largest,
  firstView,
  depth,
  heightAt = () => 0,
  middle: freeMiddle,
  isInPage = false,
}: PanZoomOptions): PanZoom => {
  const frame = useRef<HTMLDivElement>(null);
  const view = useSignal<View | null>(null);
  const size = useSignal<Position>([0, 0]);

  const limits = (): Limits => ({
    image,
    frame: size.value,
    largest: typeof largest === 'function' ? largest() : largest,
    depth: depth?.value,
  });
  const lens = () => lensOf(view.value?.scale ?? 0, limits());
  const setView = (next: View) => {
    if (size.peek()[0]) view.value = limited(next, limits());
  };
  const fromMiddle = ({ clientX, clientY }: MouseEvent): Position => {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return [0, 0];
    return [
      clientX - box.left - box.width / 2,
      clientY - box.top - box.height / 2,
    ];
  };
  const middleOf = (): Position =>
    (frame.current && freeMiddle?.(frame.current)) || [0, 0];
  const zoomAt = (factor: number, pointer: Position) => {
    const current = view.peek();
    if (current) view.value = zoomed(current, factor, pointer, limits());
  };
  /** Moves the ground from one place of the frame to a different one. */
  const drag = (from: Position, to: Position) => {
    const current = view.peek();
    if (!current) return;
    const start = pointAt(current, from, lens());
    const end = pointAt(current, to, lens());
    const x = current.x + start[0] - end[0];
    const y = current.y + start[1] - end[1];
    setView({ ...current, x, y });
  };
  const moveBy = (dx: number, dy: number) => drag([dx, dy], [0, 0]);

  useSignalEffect(() => {
    const { style } = frame.current ?? {};
    if (!view.value || !style) return;
    style.setProperty('--cx', String(view.value.x));
    style.setProperty('--cy', String(view.value.y));
    style.setProperty('--unit', `${view.value.scale}px`);
    const { sin, cos, near } = lens();
    style.setProperty('--sin', String(sin));
    style.setProperty('--cos', String(cos));
    style.setProperty('--near', String(near));
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: a stage keeps its image and its functions.
  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return;
    const measure = () => {
      const next: Position = [element.clientWidth, element.clientHeight];
      if (!next[0] || !next[1]) return;
      size.value = next;
      const current = view.peek();
      view.value = limited(current ?? firstView(limits()), limits());
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a stage keeps its image and its functions.
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const pointers = new Map<number, Position>();
    let distance = 0;
    let isDrag = false;
    const middle = () => {
      const all = [...pointers.values()];
      const x = all.reduce((sum, point) => sum + point[0], 0) / all.length;
      const y = all.reduce((sum, point) => sum + point[1], 0) / all.length;
      const spread = Math.hypot(all[0][0] - x, all[0][1] - y);
      return { x, y, spread };
    };
    const onDown = (event: PointerEvent) => {
      if (event.button) return;
      if (!pointers.size) {
        distance = 0;
        isDrag = false;
      }
      pointers.set(event.pointerId, fromMiddle(event));
    };
    const onMove = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      const isOnlyFinger = event.pointerType === 'touch' && pointers.size === 1;
      if (isInPage && isOnlyFinger) return;
      const before = middle();
      pointers.set(event.pointerId, fromMiddle(event));
      const after = middle();
      distance += Math.hypot(after.x - before.x, after.y - before.y);
      if (pointers.size > 1) distance = Infinity;
      if (distance < CLICK_DISTANCE) return;
      if (!isDrag) {
        isDrag = true;
        for (const id of pointers.keys()) element.setPointerCapture(id);
      }
      drag([before.x, before.y], [after.x, after.y]);
      if (before.spread && after.spread)
        zoomAt(after.spread / before.spread, [after.x, after.y]);
    };
    const onEnd = ({ pointerId }: PointerEvent) => pointers.delete(pointerId);
    /** The end of a movement is not a click on the entry below the pointer. */
    const onClick = (event: MouseEvent) => {
      if (!isDrag || !event.detail) return;
      isDrag = false;
      event.stopPropagation();
      event.preventDefault();
    };
    const onTouch = (event: TouchEvent) => {
      if (isInPage && event.touches.length > 1) event.preventDefault();
    };
    const onWheel = (event: WheelEvent) => {
      if (isInPage && !event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomAt(Math.exp(-event.deltaY * WHEEL_SPEED), fromMiddle(event));
    };
    const keys: Record<string, () => void> = {
      ArrowLeft: () => moveBy(-KEY_DISTANCE, 0),
      ArrowRight: () => moveBy(KEY_DISTANCE, 0),
      ArrowUp: () => moveBy(0, -KEY_DISTANCE),
      ArrowDown: () => moveBy(0, KEY_DISTANCE),
      '+': () => zoomAt(ZOOM_STEP, middleOf()),
      '=': () => zoomAt(ZOOM_STEP, middleOf()),
      '-': () => zoomAt(1 / ZOOM_STEP, middleOf()),
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const action = keys[event.key];
      if (event.target !== element || !action) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      action();
    };
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointermove', onMove);
    addEventListener('pointerup', onEnd);
    addEventListener('pointercancel', onEnd);
    element.addEventListener('click', onClick, { capture: true });
    element.addEventListener('wheel', onWheel, { passive: false });
    element.addEventListener('touchmove', onTouch, { passive: false });
    element.addEventListener('keydown', onKeyDown);
    return () => {
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onEnd);
      removeEventListener('pointercancel', onEnd);
      element.removeEventListener('click', onClick, { capture: true });
      element.removeEventListener('wheel', onWheel);
      element.removeEventListener('touchmove', onTouch);
      element.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return {
    frame,
    view,
    size,
    limits,
    lens,
    setView,
    zoom: (factor) => zoomAt(factor, middleOf()),
    positionOf: (event) => {
      const current = view.peek();
      return current
        ? groundAt(current, fromMiddle(event), lens(), heightAt)
        : [-1, -1];
    },
  };
};
