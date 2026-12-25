import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import { assetUrl } from '@/logic/asset-url';
import type { Position } from '@/logic/draw-points';
import { boundsOf, MAP_SIZE, pathsOf, squaresOf } from '@/logic/world-map';
import { ZONES, zoneOf } from '@/logic/zones';
import { isZoneHidden } from '@/state/store';
import { PointMarks } from './marks';
import { useMessages } from './messages-context';
import { usePlaceNames } from './place-name';
import { onMap, StageImage, Still } from './stage';
import styles from './world-map.module.css';

export function WorldImage({ isSmall }: { isSmall?: boolean }) {
  const { zoneTexts } = useMessages();
  return (
    <StageImage
      source={assetUrl(`/pictures/world-map${isSmall ? '-small' : ''}.webp`)}
      size={MAP_SIZE}
      label={zoneTexts.worldMap}
    />
  );
}

/** Lines and areas above the map. Their widths do not change with the zoom. */
export function MapDrawing({ children }: { children: ComponentChildren }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${MAP_SIZE.join(' ')}`}
      class={styles.drawing}
    >
      {children}
    </svg>
  );
}

export function CellArea({ cells }: { cells: number[] }) {
  const { fill, edge } = useMemo(() => pathsOf(cells), [cells]);
  return (
    <g class={styles.area}>
      <path d={fill} class={styles.fill} />
      <path d={edge} class={styles.edge} />
    </g>
  );
}

const LABEL_WIDTH = 130;
const CELL = 64;
/** The smallest number of squares of a zone that has space for its name. */
export const cellsWithName = (scale: number) =>
  scale < 0.8 ? Infinity : Math.ceil((LABEL_WIDTH / (CELL * scale)) ** 2);

/** The space of a name, in the pixels of the map. */
const NAME_AREA = [55, 18];
const isNear = (a: Position, b: Position, factor = 1) =>
  Math.abs(a[0] - b[0]) < NAME_AREA[0] * factor &&
  Math.abs(a[1] - b[1]) < NAME_AREA[1] * factor;

const NAME_STEP = 20;
const MOST_STEPS = 4;
/** Moves a name below the marks that would cover it. */
const freePosition = ([x, y]: Position, marks: Position[]): Position => {
  let free = y;
  for (let step = 0; step < MOST_STEPS; step++) {
    const covering = marks.filter((mark) => isNear(mark, [x, free]));
    if (!covering.length) break;
    free = Math.max(...covering.map((mark) => mark[1])) + NAME_STEP;
  }
  return [x, free];
};

interface NamesProps {
  smallest: number;
  selected?: number;
  /** The names do not cover these positions. */
  marks: Position[];
}

export function ZoneNames({ smallest, selected, marks }: NamesProps) {
  const { shortNameOf } = usePlaceNames();
  const shown = ZONES.filter(
    ({ id, cells }) =>
      cells &&
      (cells.length >= smallest || id === selected) &&
      !isZoneHidden(id),
  );
  const main = shown.find(({ id }) => id === selected)?.center;
  return (
    <>
      {shown.map(({ id, center }) => {
        const [x, y] = center as Position;
        if (id !== selected && main && isNear(main, [x, y], 1.5)) return null;
        return (
          <span
            key={id}
            class={styles.name}
            data-selected={id === selected || undefined}
            style={onMap([x, y], freePosition([x, y], marks))}
          >
            {shortNameOf(id)}
          </span>
        );
      })}
    </>
  );
}

interface SmallMapProps {
  points: number[];
  selected?: number;
  zone?: number;
  /** The marks of the points go to the list of points. */
  hasLinks?: boolean;
}

const WORLD_PART: Position = [2048, 1352];
const CLOSE_PART: Position = [308, 185];
const ZONE_MARGIN = 1.15;

/** A map that does not move: near a point or a zone, or with all the world. */
export function SmallMap({ points, selected, zone, hasLinks }: SmallMapProps) {
  const squares = squaresOf(points);
  const cells = zone === undefined ? undefined : zoneOf(zone).cells;
  const isClose = cells || selected !== undefined;
  let part = isClose ? CLOSE_PART : WORLD_PART;
  let center: Position | undefined;
  if (cells) {
    const { x, y } = boundsOf(cells);
    const ratio = CLOSE_PART[0] / CLOSE_PART[1];
    const width =
      Math.max(x.high - x.low, (y.high - y.low) * ratio) * ZONE_MARGIN;
    if (width > CLOSE_PART[0]) part = [width, width / ratio];
    center = [(x.low + x.high) / 2, (y.low + y.high) / 2];
  } else if (selected !== undefined) center = squares[0]?.position;
  return (
    <div data-far={isClose ? undefined : ''}>
      <Still image={MAP_SIZE} center={center} part={part} class={styles.small}>
        <WorldImage isSmall={!isClose} />
        {cells && (
          <MapDrawing>
            <g data-selected="">
              <CellArea cells={cells} />
            </g>
          </MapDrawing>
        )}
        {squares.map((square) => (
          <PointMarks
            key={square.points[0].id}
            {...square}
            selected={selected}
            hasLinks={hasLinks}
          />
        ))}
        {isClose && (
          <ZoneNames
            smallest={1}
            selected={zone}
            marks={squares.map(({ position }) => position)}
          />
        )}
      </Still>
    </div>
  );
}
