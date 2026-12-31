import { type ReadonlySignal, useComputed } from '@preact/signals';
import {
  type ComponentChildren,
  createContext,
  type HTMLAttributes,
} from 'preact';
import { useContext, useId, useRef } from 'preact/hooks';
import heights from '@/data/heights.json';
import type { Position } from '@/logic/draw-points';
import { useMessages } from './messages-context';
import styles from './stage.module.css';
import { isLargest, isSmallest, type PanZoom, ZOOM_STEP } from './use-pan-zoom';
import { VersionedImage } from './versioned-image';

/** The style that puts an element at a position of the image. See stage.module.css. */
export const at = ([x, y]: Position) => ({ '--x': x, '--y': y });

const HEIGHTS: Record<string, number> = heights;
/** The same, on the ground of the map of the world. */
export const onMap = (position: Position, moved = position) => ({
  ...at(moved),
  '--height': HEIGHTS[position.join()] ?? 0,
});

/** The width of the image on the screen, with which the browser selects a version. */
interface ImageWidth {
  sizes: string | ReadonlySignal<string>;
  loading?: 'lazy';
}
const ImageWidthContext = createContext<ImageWidth>({ sizes: '100vw' });

/** The widest panel. */
const PANEL_WIDTH = 520;

interface StillProps {
  image: Position;
  center?: Position;
  /** The width and the height of the part of the image that the frame shows. */
  part?: Position;
  /** The largest width of the frame, for the browsers that cannot measure it. */
  width?: number;
  class?: string;
  children: ComponentChildren;
}

/** A picture that does not move. */
export function Still({
  image,
  center = [image[0] / 2, image[1] / 2],
  part = image,
  width = PANEL_WIDTH,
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
      <ImageWidthContext.Provider
        value={{
          sizes: `auto, calc(min(100vw, ${width}px) * ${image[0] / part[0]})`,
          loading: 'lazy',
        }}
      >
        {children}
      </ImageWidthContext.Provider>
    </div>
  );
}

interface StageProps {
  image: Position;
  /** The width of the image in the first view, as the attribute `sizes`. Without it, the image has its best version. */
  firstSizes?: string;
  panZoom: PanZoom;
  label: string;
  class?: string;
  children: ComponentChildren;
  /** The stage is a part of a page that moves. */
  isInPage?: boolean;
  /** The user sees the stage when the page opens, so its image does not wait. */
  isAtTop?: boolean;
  /** The elements above the image, which do not move with it. */
  controls?: ComponentChildren;
  /** The stage of a dialog has a button that closes it. */
  onClose?: () => void;
  /** The stage of a page can have a button that shows it in a dialog. */
  onEnlarge?: () => void;
  events?: Pick<
    HTMLAttributes<HTMLDivElement>,
    'onClick' | 'onPointerMove' | 'onPointerLeave'
  >;
}

/** A picture that the user can move and enlarge. */
/** The first view can use a smaller version of the image. The best one loads when the user goes nearer. */
const useSizes = ({ view }: PanZoom, best: string, first = best) => {
  const firstScale = useRef<number | undefined>(undefined);
  const isNear = useRef(false);
  return useComputed(() => {
    const scale = view.value?.scale;
    firstScale.current ??= scale;
    isNear.current ||= (scale ?? 0) > (firstScale.current ?? 0);
    return isNear.current ? best : first;
  });
};

export function Stage({
  image,
  firstSizes,
  panZoom,
  label,
  class: className = '',
  children,
  isInPage,
  isAtTop,
  controls,
  onClose,
  onEnlarge,
  events,
}: StageProps) {
  const { zoneTexts, ui } = useMessages();
  const id = useId();
  const sizes = useSizes(panZoom, `${image[0]}px`, firstSizes);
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
        data-in-page={isInPage || undefined}
        style={{
          // A stage can have a different first view, so that the image does not move when the code starts.
          '--cx': `var(--first-cx, ${image[0] / 2})`,
          '--cy': `var(--first-cy, ${image[1] / 2})`,
          '--unit': `var(--first-unit, min(100cqw / ${image[0]}, 100cqh / ${image[1]}))`,
        }}
      >
        <ImageWidthContext.Provider
          value={{ sizes, loading: isInPage && !isAtTop ? 'lazy' : undefined }}
        >
          {children}
        </ImageWidthContext.Provider>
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
        {onEnlarge && (
          <div class={styles.group}>
            <button
              type="button"
              class={styles.enlarge}
              aria-label={zoneTexts.enlargeMap}
              title={zoneTexts.enlargeMap}
              onClick={onEnlarge}
            />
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
  /** The name in public/pictures. */
  name: string;
  size: Position;
  /** Without it, the picture is only decoration. */
  label?: string;
}

export function StageImage({ name, size, label = '' }: ImageProps) {
  const { sizes, loading } = useContext(ImageWidthContext);
  return (
    <VersionedImage
      name={name}
      size={size}
      loading={loading}
      sizes={sizes}
      alt={label}
      class={styles.image}
      style={{ '--w': size[0], '--h': size[1] }}
    />
  );
}
