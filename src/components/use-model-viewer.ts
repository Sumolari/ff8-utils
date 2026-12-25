import { useEffect, useRef, useState } from 'preact/hooks';
import { assetUrl } from '@/logic/asset-url';
import type { EnemyName } from '@/logic/enemies';
import type { ModelViewer } from './model-viewer';

/** The mouse can move across many rows, and only the last one needs its model. */
const LOAD_DELAY = 120;

const canMove = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Options {
  isInteractive?: boolean;
  isPaused?: boolean;
}

/** Shows the model of an enemy on a canvas. The code of the viewer loads only when it is necessary. */
export function useModelViewer(
  enemy: EnemyName,
  { isInteractive = false, isPaused = false }: Options,
) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [viewer, setViewer] = useState<ModelViewer | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );
  const [isPlaying, setPlaying] = useState(canMove);

  useEffect(() => {
    let created: ModelViewer | null = null;
    let isGone = false;
    import('./model-viewer')
      .then(({ createModelViewer }) => {
        if (isGone || !canvas.current) return;
        created = createModelViewer(canvas.current, isInteractive);
        setViewer(created);
      })
      .catch(() => {
        if (!isGone) setStatus('failed');
      });
    return () => {
      isGone = true;
      created?.dispose();
    };
  }, [isInteractive]);

  useEffect(() => {
    if (!viewer) return;
    let isGone = false;
    const finish = (result: 'ready' | 'failed') => () => {
      if (!isGone) setStatus(result);
    };
    viewer.clear();
    setStatus('loading');
    const timeout = setTimeout(
      () =>
        viewer
          .show(assetUrl(`/models/enemies/${enemy}.glb`))
          .then(finish('ready'), finish('failed')),
      LOAD_DELAY,
    );
    return () => {
      isGone = true;
      clearTimeout(timeout);
    };
  }, [viewer, enemy]);

  const moves = isPlaying && !isPaused;
  useEffect(() => viewer?.setPlaying(moves), [viewer, moves]);

  return { canvas, viewer, status, isPlaying, setPlaying };
}
