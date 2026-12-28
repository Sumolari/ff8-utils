import { useComputed } from '@preact/signals';
import type { ComponentChildren, HTMLAttributes } from 'preact';
import { useId } from 'preact/hooks';
import heights from '@/data/heights.json';
import type { Position } from '@/logic/draw-points';
import { useMessages } from './messages-context';
import styles from './stage.module.css';
import { isLargest, isSmallest, type PanZoom, ZOOM_STEP } from './use-pan-zoom';

/** The style that puts an element at a position of the image. See stage.module.css. */
export const at = ([x, y]: Position) => ({ '--x': x, '--y': y });

const HEIGHTS: Record<string, number> = heights;
/** The same, on the ground of the map of the world. */
export const onMap = (position: Position, moved = position) => ({
  ...at(moved),
  '--height': HEIGHTS[position.join()] ?? 0,
});

interface StillProps {
  image: Position;
  center?: Position;
  /** The width and the height of the part of the image that the frame shows. */
  part?: Position;
  class?: string;
  children: ComponentChildren;
}

/** A picture that does not move. */
export function Still({
  image,
  center = [image[0] / 2, image[1] / 2],
  part = image,
  class: className = '',
  children,
}: StillProps) {
  const inside = (axis: 0 | 1) =>
    part[axis] >= image[axis]
      ? image[axis] / 2
      : Math.min(
          image[axis] - part[axis] / 2,
          Math.max(part[axis] / 2, center[axis]),
        );
  return (
    <div
      data-still
      class={`${styles.frame} ${className}`}
      style={{
        '--cx': inside(0),
        '--cy': inside(1),
        '--unit': `calc(100cqw / ${part[0]})`,
        aspectRatio: `${part[0]} / ${part[1]}`,
      }}
    >
      {children}
    </div>
  );
}

interface StageProps {
  image: Position;
  panZoom: PanZoom;
  label: string;
  class?: string;
  children: ComponentChildren;
  /** The elements above the image, which do not move with it. */
  controls?: ComponentChildren;
  /** The stage of a dialog has a button that closes it. */
  onClose?: () => void;
  events?: Pick<
    HTMLAttributes<HTMLDivElement>,
    'onClick' | 'onPointerMove' | 'onPointerLeave'
  >;
}

/** A picture that the user can move and enlarge. */
export function Stage({
  image,
  panZoom,
  label,
  class: className = '',
  children,
  controls,
  onClose,
  events,
}: StageProps) {
  const { zoneTexts, ui } = useMessages();
  const id = useId();
  const isAtStart = useComputed(() => isSmallest(panZoom)).value;
  const isAtEnd = useComputed(() => isLargest(panZoom)).value;
  return (
    <div class={`${styles.stage} ${className}`}>
      {/* biome-ignore lint/a11y/useSemanticElements: the group is not a part of a form. */}
      <div
        {...events}
        ref={panZoom.frame}
        role="group"
        aria-label={label}
        aria-describedby={id}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keys move the image.
        tabIndex={0}
        class={`${styles.frame} ${styles.moving}`}
        style={{
          // A stage can have a different first view, so that the image does not move when the code starts.
          '--cx': `var(--first-cx, ${image[0] / 2})`,
          '--cy': `var(--first-cy, ${image[1] / 2})`,
          '--unit': `var(--first-unit, min(100cqw / ${image[0]}, 100cqh / ${image[1]}))`,
        }}
      >
        {children}
      </div>
      <p id={id} class="visually-hidden">
        {zoneTexts.stageHint}
      </p>
      {controls}
      <div class={styles.buttons}>
        {onClose && (
          <div class={styles.group}>
            <button
              type="button"
              autofocus
              aria-label={ui.close}
              onClick={onClose}
            >
              ×
            </button>
          </div>
        )}
        <div class={styles.group}>
          <button
            type="button"
            aria-label={ui.zoomIn}
            aria-disabled={isAtEnd}
            onClick={() => panZoom.zoom(ZOOM_STEP)}
          >
            +
          </button>
          <button
            type="button"
            aria-label={ui.zoomOut}
            aria-disabled={isAtStart}
            onClick={() => panZoom.zoom(1 / ZOOM_STEP)}
          >
            −
          </button>
        </div>
      </div>
    </div>
  );
}

interface ImageProps {
  source: string;
  size: Position;
  /** Without it, the picture is only decoration. */
  label?: string;
}

export function StageImage({ source, size, label = '' }: ImageProps) {
  return (
    <img
      src={source}
      width={size[0]}
      height={size[1]}
      alt={label}
      draggable={false}
      decoding="async"
      class={styles.image}
      style={{ '--w': size[0], '--h': size[1] }}
    />
  );
}
