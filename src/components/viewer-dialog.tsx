import type { Position } from '@/logic/draw-points';
import { SCENES } from '@/logic/scenes';
import { type Limits, type View, viewOf } from '@/logic/view';
import { boundsOf, MAP_SIZE, squaresOf } from '@/logic/world-map';
import { zoneOf } from '@/logic/zones';
import { type Viewer, viewer, viewerOpen } from '@/state/store';
import { DialogWindow } from './dialog-window';
import { ForestStage, forestMiniMap, wholeMap } from './forest-map';
import { MapStage, useMapPanZoom } from './map-stage';
import { PointMarks } from './marks';
import { MiniMap } from './mini-map';
import { usePlaceNames } from './place-name';
import { pointsAt, SceneContent, SceneStrip } from './place-picture';
import { Stage } from './stage';
import { usePanZoom } from './use-pan-zoom';
import styles from './viewer-dialog.module.css';
import { CellArea, MAP_IMAGE, ZoneNames } from './world-map';

type PictureViewer = Extract<Viewer, { type: 'picture' }>;
type ForestViewer = Extract<Viewer, { type: 'forests' }>;
type MapViewer = Extract<Viewer, { type: 'map' }>;

/** A large picture or a large map. The user can only move it and enlarge it. */
export function ViewerDialog() {
  const { nameOf } = usePlaceNames();
  const shown = viewer.value;
  if (!shown) return null;
  const onSelect =
    shown.type === 'picture' && !shown.isFixed
      ? (scene: string) => {
          viewer.value = { ...shown, scene };
        }
      : undefined;
  const isPicture = shown.type === 'picture';
  const title = isPicture ? nameOf(shown.zone) : shown.title;
  return (
    <DialogWindow
      open={viewerOpen}
      title={title}
      class={`${styles.dialog} ${isPicture ? '' : styles.wide}`}
    >
      {shown.type === 'map' ? (
        <LargeMap {...shown} />
      ) : shown.type === 'forests' ? (
        <LargeForestMap {...shown} />
      ) : (
        <>
          <LargePicture key={shown.scene} {...shown} onSelect={onSelect} />
          <SceneStrip
            scene={shown.scene}
            zone={shown.zone}
            onSelect={onSelect}
          />
        </>
      )}
    </DialogWindow>
  );
}

const close = () => {
  viewerOpen.value = false;
};

const LARGEST_PICTURE = 4;
const NARROW = 700;

function LargePicture({
  scene,
  zone,
  points,
  onSelect,
}: PictureViewer & { onSelect?: (scene: string) => void }) {
  const { nameOf } = usePlaceNames();
  const { size } = SCENES[scene];
  /** The narrow screen of a phone shows only a part of the picture, near its point. */
  const firstView = ({ frame }: Limits): View => {
    const scales = [frame[0] / size[0], frame[1] / size[1]];
    const mark = pointsAt(scene, points)[0]?.position;
    const [x, y] = mark ?? [size[0] / 2, size[1] / 2];
    const scale = frame[0] < NARROW ? Math.max(...scales) : Math.min(...scales);
    // The name at the right of the point needs space next to the small map.
    const shift = frame[0] < NARROW ? frame[0] / 4 / scale : 0;
    return { x: x + shift, y, scale };
  };
  const panZoom = usePanZoom({
    image: size,
    largest: LARGEST_PICTURE,
    firstView,
  });
  return (
    <Stage
      image={size}
      panZoom={panZoom}
      onClose={close}
      label={nameOf(zone)}
      class={styles.picture}
      controls={<MiniMap name={scene} image={size} panZoom={panZoom} />}
    >
      <SceneContent
        scene={scene}
        zone={zone}
        points={points}
        selected={points.length === 1 ? points[0] : undefined}
        hasName
        onSelect={onSelect}
      />
    </Stage>
  );
}

const FIRST_MAP_SCALE = 1.7;
const MARGIN = 90;
const NARROW_MARGIN = 40;

const firstMapView = (inView: Position[], limits: Limits) =>
  viewOf(
    inView,
    { ...limits, largest: FIRST_MAP_SCALE },
    limits.frame[0] < NARROW ? NARROW_MARGIN : MARGIN,
  );

function LargeMap({ title, points, zone }: MapViewer) {
  const squares = squaresOf(points);
  const positions = squares.map(({ position }) => position);
  const cells = zone === undefined ? undefined : zoneOf(zone).cells;
  const bounds = cells && boundsOf(cells);
  const inView: Position[] = bounds
    ? [
        [bounds.x.low, bounds.y.low],
        [bounds.x.high, bounds.y.high],
      ]
    : positions;
  const panZoom = useMapPanZoom((limits) => firstMapView(inView, limits));
  const selected = points.length === 1 ? points[0] : undefined;
  return (
    <MapStage
      panZoom={panZoom}
      onClose={close}
      label={title}
      class={styles.map}
      controls={
        <MiniMap
          name={MAP_IMAGE}
          image={MAP_SIZE}
          panZoom={panZoom}
          points={points}
        />
      }
      terrainDrawing={() => ({
        hasZones: false,
        hasRegions: false,
        pointedZone: 0,
        selectedZone: cells && zone ? zone : 0,
        shownRegion: 0,
      })}
      drawing={
        cells && (
          <g data-selected="">
            <CellArea cells={cells} />
          </g>
        )
      }
    >
      {squares.map((square) => (
        <PointMarks
          key={square.points[0].id}
          {...square}
          selected={selected}
          hasName
          hasLinks
        />
      ))}
      <ZoneNames
        smallest={Number.POSITIVE_INFINITY}
        selected={zone}
        marks={positions}
      />
    </MapStage>
  );
}

function LargeForestMap({ title, marks, inView, route }: ForestViewer) {
  const panZoom = useMapPanZoom((limits) =>
    inView ? firstMapView(inView, limits) : wholeMap(),
  );
  return (
    <ForestStage
      panZoom={panZoom}
      marks={marks}
      route={route}
      label={title}
      onClose={close}
      class={styles.map}
      controls={forestMiniMap(route, panZoom)}
    />
  );
}
