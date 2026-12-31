import { useComputed } from '@preact/signals';
import { useRef } from 'preact/hooks';
import type { Position } from '@/logic/draw-points';
import { fitScale, pointAt } from '@/logic/view';
import { squaresOf } from '@/logic/world-map';
import styles from './mini-map.module.css';
import type { PanZoom } from './use-pan-zoom';
import { VersionedImage } from './versioned-image';

interface Props {
  /** The name in public/pictures. */
  name: string;
  image: Position;
  panZoom: PanZoom;
  /** Points of the map of the world. */
  points?: number[];
  loading?: 'lazy';
}

/** All the image, with the part that the large one shows. The keys move the large one. */
export function MiniMap({ name, image, panZoom, points = [], loading }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const part = useComputed(() => {
    const { value: view } = panZoom.view;
    const [width, height] = panZoom.size.value;
    if (!view || view.scale <= fitScale({ image, frame: [width, height] }))
      return undefined;
    const lens = panZoom.lens();
    // The line stays complete at the edges of the image.
    const edge = image[0] / 200;
    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]
      .map(([x, y]) =>
        pointAt(view, [(x * width) / 2, (y * height) / 2], lens)
          .map((value, axis) =>
            Math.min(image[axis] - edge, Math.max(edge, value)),
          )
          .join(),
      )
      .join(' ');
  }).value;
  if (!part) return null;
  const move = (event: PointerEvent) => {
    const area = box.current?.getBoundingClientRect();
    const { value: view } = panZoom.view;
    if (!area || !view) return;
    panZoom.setView({
      ...view,
      x: ((event.clientX - area.left) / area.width) * image[0],
      y: ((event.clientY - area.top) / area.height) * image[1],
    });
  };
  return (
    <div
      ref={box}
      aria-hidden="true"
      data-mini-map
      class={styles.miniMap}
      style={{ aspectRatio: image.join('/') }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
      }}
    >
      <VersionedImage
        name={name}
        size={image}
        loading={loading}
        // The widths of the box in the styles.
        sizes="(width < 700px) 123px, 205px"
        alt=""
      />
      {squaresOf(points).map(({ position: [x, y] }) => (
        <i
          key={`${x} ${y}`}
          class={styles.point}
          style={{
            left: `${(x / image[0]) * 100}%`,
            top: `${(y / image[1]) * 100}%`,
          }}
        />
      ))}
      <svg
        aria-hidden="true"
        class={styles.part}
        viewBox={`0 0 ${image.join(' ')}`}
      >
        <polygon points={part} />
      </svg>
    </div>
  );
}
