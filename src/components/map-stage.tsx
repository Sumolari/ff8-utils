import {
  type ReadonlySignal,
  type Signal,
  useComputed,
  useSignal,
  useSignalEffect,
} from '@preact/signals';
import type { ComponentChildren, ComponentProps } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Position } from '@/logic/draw-points';
import { isTilted, type Limits, pointAt, type View } from '@/logic/view';
import { MAP_SIZE } from '@/logic/world-map';
import styles from './map-stage.module.css';
import { Stage } from './stage';
import type { TerrainDrawing, TerrainViewer } from './terrain-viewer';
import { type PanZoom, type PanZoomOptions, usePanZoom } from './use-pan-zoom';
import { MapDrawing, WorldImage } from './world-map';

const LARGEST_FLAT = 3;
const LARGEST = 7;
/** The code and the first files load a little before the map needs them. */
const LOAD_SCALE = 1;
const RISE_TIME = 500;

const canMove = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface MapPanZoom extends PanZoom {
  viewer: Signal<TerrainViewer | null>;
  /** The 3D model is in the place of the flat image. */
  isDeep: ReadonlySignal<boolean>;
}

/** A map that shows its 3D model when the user is near. Without WebGL, it is always flat. */
export const useMapPanZoom = (
  firstView: (limits: Limits) => View,
  { middle, isInPage }: Pick<PanZoomOptions, 'middle' | 'isInPage'> = {},
) => {
  const viewer = useSignal<TerrainViewer | null>(null);
  const depth = useSignal(0);
  const panZoom = usePanZoom({
    image: MAP_SIZE,
    largest: () => (viewer.value ? LARGEST : LARGEST_FLAT),
    firstView,
    middle,
    isInPage,
    depth,
    heightAt: (point) => viewer.peek()?.heightAt(point) ?? 0,
  });
  const { view } = panZoom;
  const isDeep = useComputed(
    () => depth.value > 0 && isTilted(view.value?.scale ?? 0),
  );
  /** If the user is already near when the model is ready, the ground rises slowly. */
  useSignalEffect(() => {
    if (!viewer.value) {
      depth.value = 0;
      return;
    }
    if (!isTilted(view.peek()?.scale ?? 0) || !canMove()) {
      depth.value = 1;
      return;
    }
    const start = performance.now();
    let request = requestAnimationFrame(function rise(now) {
      depth.value = Math.min(1, Math.max(0.001, (now - start) / RISE_TIME));
      if (depth.value < 1) request = requestAnimationFrame(rise);
    });
    return () => cancelAnimationFrame(request);
  });
  return { ...panZoom, viewer, isDeep };
};

interface Props
  extends Omit<ComponentProps<typeof Stage>, 'image' | 'panZoom'> {
  panZoom: MapPanZoom;
  /** The lines and the areas of the flat map. */
  drawing: ComponentChildren;
  /** The same lines and areas, for the 3D model. */
  terrainDrawing: () => TerrainDrawing;
}

export function MapStage({
  panZoom,
  drawing,
  terrainDrawing,
  children,
  ...stage
}: Props) {
  const isDeep = panZoom.isDeep.value;
  return (
    <Stage {...stage} image={MAP_SIZE} panZoom={panZoom}>
      <div class={isDeep ? styles.hidden : undefined}>
        <WorldImage />
        <MapDrawing>{drawing}</MapDrawing>
      </div>
      <Terrain panZoom={panZoom} drawing={terrainDrawing} />
      {children}
    </Stage>
  );
}

const cornersOf = ([width, height]: Position): Position[] =>
  [-0.5, 0.5].flatMap((x) =>
    [-0.5, 0.5].map((y): Position => [x * width, y * height]),
  );

interface TerrainProps {
  panZoom: MapPanZoom;
  drawing: () => TerrainDrawing;
}

function Terrain({ panZoom, drawing }: TerrainProps) {
  const { view, size, viewer, lens, isDeep } = panZoom;
  const canvas = useRef<HTMLCanvasElement>(null);
  const mustLoad = useSignal(false);
  useSignalEffect(() => {
    if ((view.value?.scale ?? 0) > LOAD_SCALE) mustLoad.value = true;
  });

  // The signal can change before the effect of this render, which would then load the model two times.
  const { value: isNeeded } = mustLoad;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the signals do not change.
  useEffect(() => {
    const element = canvas.current;
    if (!isNeeded || !element) return;
    let created: TerrainViewer | null = null;
    let isGone = false;
    const onLost = () => {
      viewer.value = null;
    };
    element.addEventListener('webglcontextlost', onLost);
    import('./terrain-viewer')
      .then(({ createTerrainViewer }) => createTerrainViewer(element))
      .then((next) => {
        if (isGone) {
          next.dispose();
          return;
        }
        created = next;
        viewer.value = next;
      })
      // The flat map stays.
      .catch(() => undefined);
    return () => {
      isGone = true;
      element.removeEventListener('webglcontextlost', onLost);
      viewer.value = null;
      created?.dispose();
    };
  }, [isNeeded]);

  useSignalEffect(() => {
    if (!view.value || !isDeep.value) return;
    const current = view.value;
    const corners = cornersOf(size.value).map((corner) =>
      pointAt(current, corner, lens()),
    );
    viewer.value?.show(current, lens(), size.value, corners);
  });
  // The layers and the selection can also change without a movement of the map.
  const shown = drawing();
  const { value: ready } = viewer;
  useEffect(() => ready?.setDrawing(shown));

  return (
    <canvas
      ref={canvas}
      class={`${styles.canvas} ${isDeep.value ? '' : styles.hidden}`}
    />
  );
}
