import {
  type Signal,
  untracked,
  useComputed,
  useSignal,
  useSignalEffect,
} from '@preact/signals';
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { useEventName, useHiddenName } from '@/i18n/story-name';
import { DRAW_POINTS, type Position, stateOfPoint } from '@/logic/draw-points';
import type { EnemyName } from '@/logic/enemies';
import { stateAt } from '@/logic/story';
import { type Limits, lensOf, pixelOf, pointAt, type View } from '@/logic/view';
import {
  boundsOf,
  MAP_SIZE,
  pathsOf,
  positionOfEntry,
  regionAt,
  squaresOf,
  zoneAt,
} from '@/logic/world-map';
import { REGION_TINTS } from '@/logic/world-map.build';
import {
  CHOCOBO_FOREST,
  ENTRANCES,
  type Entrance,
  enemiesOfRegion,
  NEW_ENEMIES_STORY,
  parseEntry,
  REGIONS,
  type Region,
  ZONES,
  zoneOf,
} from '@/logic/zones';
import {
  isEnemyHidden,
  isEventHidden,
  isZoneHidden,
  layout,
  MAP_LAYERS,
  mapDetail,
  mapLayers,
  mapTarget,
  setLayer,
  storyPoint,
} from '@/state/store';
import { EnemyLinks } from './enemy-link';
import { EnemyThumbnail } from './enemy-thumbnail';
import styles from './map-page.module.css';
import { type MapPanZoom, MapStage, useMapPanZoom } from './map-stage';
import { PointMarks } from './marks';
import { useFormats, useMessages } from './messages-context';
import { MiniMap } from './mini-map';
import { usePlaceNames } from './place-name';
import { PointDetails } from './point-panel';
import { onMap } from './stage';
import pageStyles from './table-page.module.css';
import type { PanZoom } from './use-pan-zoom';
import { Window } from './window';
import { CellArea, cellsWithName, MAP_IMAGE, ZoneNames } from './world-map';
import { ZoneDetails } from './zone-panel';

export function MapPage() {
  const { pages } = useMessages();
  const title = useEntryTitle();
  const selected = mapDetail.locked.value;
  return (
    <main class={`${pageStyles.page} ${styles.page}`}>
      <Window
        title={pages.map}
        class={`${pageStyles.list} ${styles.mapWindow}`}
      >
        <WorldMap />
      </Window>
      {selected && layout.value !== 'phone' && (
        <Window title={title(selected)} class={styles.panel}>
          <MapEntryDetails key={selected} name={selected} />
        </Window>
      )}
    </main>
  );
}

/** Returns a function that gives the title of the window of an entry. */
export const useEntryTitle = () => {
  const { zoneTexts } = useMessages();
  return (name: string) =>
    parseEntry(name)?.kind === 'point' ? zoneTexts.point : zoneTexts.zone;
};

export function MapEntryDetails({ name }: { name: string }) {
  const entry = parseEntry(name);
  if (!entry) return null;
  return entry.kind === 'point' ? (
    <PointDetails id={entry.id} isOnMap />
  ) : (
    <ZoneDetails id={entry.id} isOnMap />
  );
}

/** With less zoom, there is no space for all the points of a square. */
const FAR_SCALE = 0.6;
const NEAR_SCALE = 1.15;
const PHONE_WIDTH = 700;
const PHONE_VIEW: View = { x: 760, y: 600, scale: 0.9 };
const EDGE = 40;
/** The width of the image in these first views. */
const FIRST_SIZES = `(width < ${PHONE_WIDTH}px) ${MAP_SIZE[0] * PHONE_VIEW.scale}px, min(100vw, ${(100 * MAP_SIZE[0]) / MAP_SIZE[1]}vh)`;

const firstView = ({ frame }: Limits): View =>
  frame[0] < PHONE_WIDTH
    ? PHONE_VIEW
    : { x: MAP_SIZE[0] / 2, y: MAP_SIZE[1] / 2, scale: 0 };

/** The width of the part at the right that the panel covers. */
const coveredWidth = (frame: HTMLElement) =>
  mapDetail.locked.value && layout.value !== 'phone'
    ? Number.parseFloat(
        getComputedStyle(frame).getPropertyValue('--panel-cover'),
      ) || 0
    : 0;
const freeMiddle = (frame: HTMLElement): Position => [
  -coveredWidth(frame) / 2,
  0,
];

/** Keeps the selected entry in view: a link opens the map, and the panel covers a part of it. */
const useSelectedInView = ({
  frame,
  view,
  size,
  lens,
  setView,
}: MapPanZoom) => {
  const covered = () => (frame.current ? coveredWidth(frame.current) : 0);
  /** Puts a place in the middle of the part without the panel. */
  const showInMiddle = ([x, y]: Position, scale: number) => {
    const middle = pointAt(
      { x: 0, y: 0, scale },
      [-covered() / 2, 0],
      lensOf(scale, { frame: size.peek(), depth: Number(lens().sin > 0) }),
    );
    setView({ x: x - middle[0], y: y - middle[1], scale });
  };
  useSignalEffect(() => {
    const target = mapTarget.value;
    const current = view.value;
    if (!target || !current) return;
    mapTarget.value = null;
    const position = positionOfEntry(target);
    if (!position) return;
    showInMiddle(position, Math.max(current.scale, NEAR_SCALE));
  });
  const keepInView = (selected: string, [width, height]: Position) => {
    const current = view.value;
    const position = positionOfEntry(selected);
    if (!position || !current) return;
    const [right, down] = pixelOf(current, position, lens());
    const isOut =
      right < EDGE - width / 2 ||
      right > width / 2 - covered() - EDGE ||
      Math.abs(down) > height / 2 - EDGE;
    if (isOut) showInMiddle(position, current.scale);
  };
  // Only a selection or a new size moves the map, so the user can move it away.
  useSignalEffect(() => {
    const selected = mapDetail.locked.value;
    const frameSize = size.value;
    if (selected) untracked(() => keepInView(selected, frameSize));
  });
};

function WorldMap() {
  const { zoneTexts } = useMessages();
  const panZoom = useMapPanZoom(firstView, { middle: freeMiddle });
  useSelectedInView(panZoom);
  const { view } = panZoom;
  const pointedZone = useSignal<number | null>(null);
  const pointedRegion = useSignal<number | null>(null);
  /** The card of a region with this state stays, so the user can use its links. */
  const fixedRegion = useSignal<number | null>(null);
  const layers = mapLayers.value;
  const isFar = useComputed(() => (view.value?.scale ?? 0) <= FAR_SCALE).value;
  const smallest = useComputed(() =>
    cellsWithName(view.value?.scale ?? 0),
  ).value;
  const selected =
    layout.value === 'phone' ? mapDetail.shown.value : mapDetail.locked.value;
  const entry = selected ? parseEntry(selected) : undefined;
  const selectedZone = entry?.kind === 'zone' ? entry.id : undefined;
  const select = (name: string) => mapDetail.toggleLock(name);

  return (
    <MapStage
      panZoom={panZoom}
      firstSizes={FIRST_SIZES}
      label={zoneTexts.worldMap}
      class={styles.map}
      events={{
        onPointerMove: (event) => {
          if (event.pointerType !== 'mouse') return;
          const position = panZoom.positionOf(event);
          pointedZone.value = zoneAt(position)?.id ?? null;
          pointedRegion.value = regionAt(position)?.id ?? null;
        },
        onPointerLeave: () => {
          pointedZone.value = null;
          pointedRegion.value = null;
        },
        onClick: (event) => {
          if ((event.target as Element).closest('button')) return;
          const position = panZoom.positionOf(event);
          const zone = zoneAt(position);
          const region = regionAt(position);
          if (layers.has('enemies') && region)
            fixedRegion.value =
              fixedRegion.value === region.id ? null : region.id;
          if (layers.has('zones') && zone) select(`zone-${zone.id}`);
        },
      }}
      controls={
        <>
          <Layers />
          <MiniMap name={MAP_IMAGE} image={MAP_SIZE} panZoom={panZoom} />
          {layers.has('enemies') && (
            <RegionCard
              pointed={pointedRegion}
              fixed={fixedRegion}
              panZoom={panZoom}
            />
          )}
        </>
      }
      terrainDrawing={() => ({
        hasZones: layers.has('zones'),
        hasRegions: layers.has('enemies'),
        pointedZone: layers.has('zones') ? (pointedZone.value ?? 0) : 0,
        selectedZone: selectedZone ?? 0,
        shownRegion: layers.has('enemies')
          ? (fixedRegion.value ?? pointedRegion.value ?? -1) + 1
          : 0,
      })}
      drawing={
        <>
          {layers.has('zones') && <ZoneLines pointed={pointedZone} />}
          {layers.has('enemies') && (
            <RegionAreas pointed={pointedRegion} fixed={fixedRegion} />
          )}
          {selectedZone !== undefined && (
            <g data-selected="">
              <CellArea cells={zoneOf(selectedZone).cells ?? NO_CELLS} />
            </g>
          )}
        </>
      }
    >
      <div data-far={isFar ? '' : undefined}>
        {layers.has('zones') && (
          <ZoneNames
            smallest={smallest}
            selected={selectedZone}
            marks={ALL_MARKS}
          />
        )}
        {layers.has('enemies') && <RegionEnemies />}
        {layers.has('points') && (
          <Points
            selected={entry?.kind === 'point' ? entry.id : undefined}
            onSelect={(id) => select(`point-${id}`)}
          />
        )}
        {layers.has('entrances') && (
          <Entrances
            selected={selectedZone}
            onSelect={(id) => select(`zone-${id}`)}
          />
        )}
      </div>
    </MapStage>
  );
}

const NO_CELLS: number[] = [];
const ALL_MARKS = squaresOf(DRAW_POINTS.map(({ id }) => id)).map(
  ({ position }) => position,
);

function Layers() {
  const { zoneTexts } = useMessages();
  const isOpen = useSignal(false);
  const names = zoneTexts.layerNames;
  return (
    <div class={styles.layers} data-open={isOpen.value || undefined}>
      <button
        type="button"
        class={`button ${styles.layersButton}`}
        aria-expanded={isOpen.value}
        onClick={() => {
          isOpen.value = !isOpen.value;
        }}
      >
        {zoneTexts.layers}
      </button>
      <fieldset class={styles.layerList}>
        <legend>{zoneTexts.layers}</legend>
        {MAP_LAYERS.map((layer) => (
          <div key={layer}>
            <label>
              <input
                type="checkbox"
                checked={mapLayers.value.has(layer)}
                onChange={({ currentTarget }) =>
                  setLayer(layer, currentTarget.checked)
                }
              />
              {names[layer]}
            </label>
            {layer === 'entrances' && mapLayers.value.has(layer) && <Legend />}
          </div>
        ))}
      </fieldset>
    </div>
  );
}

function Legend() {
  const { legend } = useMessages().zoneTexts;
  return (
    <ul class={styles.legend}>
      <li>
        <i class={styles.entranceIcon} /> {legend.place}
      </li>
      <li data-forest>
        <i class={styles.entranceIcon} /> {legend.forest}
      </li>
      <li data-dim>
        <i class={styles.entranceIcon} /> {legend.closed}
      </li>
    </ul>
  );
}

const ALL_EDGES = ZONES.map(({ cells }) =>
  cells ? pathsOf(cells).edge : '',
).join('');

function ZoneLines({ pointed }: { pointed: Signal<number | null> }) {
  const cells =
    pointed.value === null ? undefined : zoneOf(pointed.value).cells;
  return (
    <>
      <path d={ALL_EDGES} class={styles.zoneLines} />
      {cells && (
        <g data-pointed="">
          <CellArea cells={cells} />
        </g>
      )}
    </>
  );
}

interface RegionProps {
  pointed: Signal<number | null>;
  fixed: Signal<number | null>;
}

const shownRegion = ({ pointed, fixed }: RegionProps) =>
  fixed.value ?? pointed.value;

function RegionAreas(props: RegionProps) {
  const shown = shownRegion(props);
  const sorted = REGIONS.toSorted(
    (a, b) => Number(a.id === shown) - Number(b.id === shown),
  );
  return (
    <>
      {sorted.map(({ id, cells }) => (
        <g
          key={id}
          class={styles.region}
          data-tint={REGION_TINTS[id]}
          data-pointed={id === shown ? '' : undefined}
        >
          <CellArea cells={cells} />
        </g>
      ))}
    </>
  );
}

/** Small regions have space only for the number of enemies. */
const iconsFor = ({ cells }: Region) => {
  if (cells.length < 3) return 0;
  if (cells.length < 8) return 2;
  return cells.length < 20 ? 4 : 6;
};

function RegionEnemies() {
  const story = storyPoint.value;
  return (
    <>
      {REGIONS.map((region) => {
        const all = Object.keys(
          enemiesOfRegion(region, story).now,
        ) as EnemyName[];
        const shown = all
          .filter((enemy) => !isEnemyHidden(enemy))
          .slice(0, iconsFor(region));
        const more = all.length - shown.length;
        const cells = shown.length + Number(more > 0);
        const rows = shown.length > 2 ? 2 : 1;
        return (
          <span
            key={region.id}
            aria-hidden="true"
            class={styles.regionEnemies}
            style={{
              ...onMap(region.center),
              '--in-row': Math.ceil(cells / rows),
            }}
          >
            {shown.map((enemy) => (
              <EnemyThumbnail key={enemy} enemy={enemy} />
            ))}
            {more > 0 && <b>{shown.length ? `+${more}` : more}</b>}
          </span>
        );
      })}
    </>
  );
}

const CARD_SPACE = 14;

/** The enemies of the region below the pointer, or of the one that the user selects. */
function RegionCard({
  pointed,
  fixed,
  panZoom,
}: RegionProps & { panZoom: PanZoom }) {
  const { grounds, zoneTexts } = useMessages();
  const { formatList } = useFormats();
  const eventName = useEventName();
  const hiddenName = useHiddenName();
  const card = useRef<HTMLDivElement>(null);
  const id = shownRegion({ pointed, fixed });
  const region = REGIONS.find((entry) => entry.id === id);
  const view = panZoom.view.value;
  const [width, height] = panZoom.size.value;

  useLayoutEffect(() => {
    const element = card.current;
    if (!element || !region || !view) return;
    const { x, y } = boundsOf(region.cells);
    const middle = (y.low + y.high) / 2;
    const onScreen = (point: Position) => {
      const [right, down] = pixelOf(view, point, panZoom.lens());
      return [right + width / 2, down + height / 2];
    };
    const { offsetWidth, offsetHeight } = element;
    const right = onScreen([x.high, middle])[0] + CARD_SPACE;
    const left = onScreen([x.low, middle])[0] - CARD_SPACE - offsetWidth;
    const inside = (value: number, size: number, length: number) =>
      Math.max(CARD_SPACE, Math.min(length - size - CARD_SPACE, value));
    const hasSpace = right + offsetWidth + CARD_SPACE < width;
    element.style.left = `${inside(hasSpace ? right : left, offsetWidth, width)}px`;
    element.style.top = `${inside(onScreen([x.low, y.low])[1], offsetHeight, height)}px`;
  });

  if (!region) return null;
  const { now, later } = enemiesOfRegion(region, storyPoint.value);
  const namesOf = (enemies: typeof now) => Object.keys(enemies) as EnemyName[];
  const noteOf = (enemies: typeof now) => (enemy: EnemyName) =>
    formatList((enemies[enemy] ?? []).map((ground) => grounds[ground]));
  const event = isEventHidden(NEW_ENEMIES_STORY)
    ? hiddenName(NEW_ENEMIES_STORY)
    : eventName(NEW_ENEMIES_STORY);
  return (
    <div
      ref={card}
      class={styles.card}
      data-fixed={fixed.value !== null || undefined}
    >
      <h3>
        {zoneTexts.regionEnemies} <small>{namesOf(now).length}</small>
      </h3>
      <EnemyLinks enemies={namesOf(now)} noteOf={noteOf(now)} />
      {later && (
        <>
          <h3>
            {zoneTexts.newEnemies} <small>{namesOf(later).length}</small>
          </h3>
          <p>{fill(zoneTexts.newEnemiesHint, { event })}</p>
          <EnemyLinks enemies={namesOf(later)} noteOf={noteOf(later)} />
        </>
      )}
    </div>
  );
}

interface PointsProps {
  selected?: number;
  onSelect: (id: number) => void;
}

function Points({ selected, onSelect }: PointsProps) {
  const ids = DRAW_POINTS.filter(
    ({ id, zone }) => id === selected || !isZoneHidden(zone),
  )
    // The square shows first a point that the player can use now.
    .sort(
      (a, b) =>
        Number(stateOfPoint(b, storyPoint.value) === 'now') -
        Number(stateOfPoint(a, storyPoint.value) === 'now'),
    )
    .map(({ id }) => id);
  const key = ids.join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key has all the points.
  const squares = useMemo(() => squaresOf(ids), [key]);
  return (
    <>
      {squares.map((square) => (
        <PointMarks
          key={String(square.position)}
          {...square}
          selected={selected}
          hasName
          onSelect={onSelect}
        />
      ))}
    </>
  );
}

/** The side of the names that would cover other names or icons. The others are on the right. */
const NAME_SIDES: Record<number, string> = {
  65: 'top',
  85: 'bottom',
  92: 'bottom-right',
  129: 'left',
  137: 'left',
  135: 'left',
  138: 'left',
  111: 'left',
  110: 'bottom',
  156: 'bottom-left',
  157: 'top',
  145: 'left',
  183: 'left',
  170: 'top',
  173: 'bottom',
  148: 'top',
};

function Entrances({ selected, onSelect }: PointsProps) {
  const { areas, zoneTexts } = useMessages();
  const { nameOf } = usePlaceNames();
  const textOf = ({ area, zone }: Entrance) =>
    area ? areas[area] : nameOf(zone);
  const chosen = selected === undefined ? undefined : zoneOf(selected);
  const isSelected = ({ area, zone }: Entrance) =>
    zone === selected || (area !== undefined && area === chosen?.area);
  return (
    <>
      {ENTRANCES.map((entrance) => {
        const { x, y, zone, period, isApproximate } = entrance;
        const isHidden = isZoneHidden(zone);
        const isForest = zone === CHOCOBO_FOREST;
        const isOpen = stateAt([period], storyPoint.value) === 'now';
        const name = isHidden ? zoneTexts.hiddenArea : textOf(entrance);
        const title = isApproximate
          ? fill(zoneTexts.approximate, { place: name })
          : name;
        const position: Position = [x, y];
        return (
          <button
            key={position.join()}
            type="button"
            tabIndex={-1}
            class={styles.entrance}
            style={onMap(position)}
            aria-label={title}
            title={title}
            data-forest={isForest || undefined}
            data-dim={!isOpen || undefined}
            data-chosen={isSelected(entrance) || undefined}
            data-side={NAME_SIDES[zone]}
            onClick={() => onSelect(zone)}
          >
            <i class={styles.entranceIcon} />
            {!isForest && !isHidden && <span>{name}</span>}
          </button>
        );
      })}
    </>
  );
}
