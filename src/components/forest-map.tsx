import { useComputed } from '@preact/signals';
import type { ComponentProps } from 'preact';
import type { Position } from '@/logic/draw-points';
import { type Limits, type View, viewOf } from '@/logic/view';
import { MAP_SIZE } from '@/logic/world-map';
import { type ForestPlaces, openViewer } from '@/state/store';
import styles from './chocobo-page.module.css';
import { type MapPanZoom, MapStage, useMapPanZoom } from './map-stage';
import { MiniMap } from './mini-map';
import { onMap } from './stage';
import { cellsWithName, MAP_IMAGE, ZoneNames } from './world-map';

const HEIGHT = 320;
const LARGEST_FIRST = 1;
const MARGIN = 50;

/** The smallest scale: the limits make it larger. */
export const wholeMap = (): View => ({
  x: MAP_SIZE[0] / 2,
  y: MAP_SIZE[1] / 2,
  scale: 0,
});

/** The first view before the code starts, with the same rules as viewOf. */
const firstStyle = (points: Position[]) => {
  const range = (axis: 0 | 1) => {
    const values = points.map((point) => point[axis]);
    return { low: Math.min(...values), high: Math.max(...values) };
  };
  const [x, y] = [range(0), range(1)];
  const scales = [`${LARGEST_FIRST}px`];
  const addScale = (frame: string, { low, high }: typeof x) => {
    if (high > low) scales.push(`(${frame} - ${2 * MARGIN}px) / ${high - low}`);
  };
  addScale('100cqw', x);
  addScale('100cqh', y);
  const half = HEIGHT / LARGEST_FIRST / 2;
  const middle = Math.min(
    MAP_SIZE[1] - half,
    Math.max(points.length > 1 ? 0 : half, (y.low + y.high) / 2),
  );
  return {
    '--first-cx': (x.low + x.high) / 2,
    '--first-cy': middle,
    '--first-unit': `min(${scales.join(', ')})`,
  };
};

interface MapProps extends ForestPlaces {
  panZoom: MapPanZoom;
  label: string;
}

/** The marks of the forests and the way, on a map of the page or of the dialog. */
export function ForestStage({
  panZoom,
  marks,
  route = [],
  ...stage
}: MapProps &
  Pick<
    ComponentProps<typeof MapStage>,
    | 'class'
    | 'controls'
    | 'firstSizes'
    | 'isAtTop'
    | 'isInPage'
    | 'onClose'
    | 'onEnlarge'
  >) {
  const { view } = panZoom;
  const smallest = useComputed(() =>
    cellsWithName(view.value?.scale ?? 0),
  ).value;
  return (
    <MapStage
      {...stage}
      panZoom={panZoom}
      drawing={null}
      terrainDrawing={() => ({
        hasZones: false,
        hasRegions: false,
        pointedZone: 0,
        selectedZone: 0,
        shownRegion: 0,
      })}
    >
      {route.map((point) => (
        <i
          key={point.join()}
          data-route
          class={styles.step}
          style={onMap(point)}
        />
      ))}
      <ZoneNames
        smallest={smallest}
        marks={marks.map(({ position }) => position)}
      />
      {marks.map(({ letter, position }) => (
        <span
          key={letter}
          aria-hidden="true"
          class={`${styles.mark} ${styles.letter}`}
          style={onMap(position)}
        >
          {letter}
        </span>
      ))}
    </MapStage>
  );
}

/** The small map would cover the end of the way. */
export const forestMiniMap = (
  route: Position[] | undefined,
  panZoom: MapPanZoom,
  loading?: 'lazy',
) =>
  !route && (
    <MiniMap
      name={MAP_IMAGE}
      image={MAP_SIZE}
      panZoom={panZoom}
      loading={loading}
    />
  );

/** A map of the world in the page, with the letters of the forests, that the user can move and enlarge. */
export function ForestMap({
  label,
  isAtTop,
  ...places
}: ForestPlaces & { label: string; isAtTop?: boolean }) {
  const { inView, route } = places;
  const firstView = (limits: Limits): View =>
    inView
      ? viewOf(inView, { ...limits, largest: LARGEST_FIRST }, MARGIN)
      : wholeMap();
  const panZoom = useMapPanZoom(firstView, { isInPage: true });
  return (
    <div
      class={styles.map}
      style={{
        '--height-of-map': `${HEIGHT}px`,
        ...(inView && firstStyle(inView)),
      }}
      data-whole={inView ? undefined : ''}
    >
      <ForestStage
        {...places}
        panZoom={panZoom}
        isInPage
        isAtTop={isAtTop}
        label={label}
        firstSizes={inView ? undefined : '(width < 900px) 100vw, 640px'}
        class={styles.stage}
        controls={forestMiniMap(route, panZoom, 'lazy')}
        onEnlarge={() =>
          openViewer({ type: 'forests', title: label, ...places })
        }
      />
    </div>
  );
}
