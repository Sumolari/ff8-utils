import { fill } from '@/i18n/format';
import { assetUrl } from '@/logic/asset-url';
import type { EnemyName } from '@/logic/enemies';
import { modelEnemy, modelOpen, openModel } from '@/state/store';
import { Dialog } from './dialog';
import styles from './enemy-model.module.css';
import { useMessages } from './messages-context';
import { useModelViewer } from './use-model-viewer';
import { Window } from './window';

const ROTATION_STEP = Math.PI / 8;
const ZOOM_STEP = 0.8;

const urlOf = (enemy: EnemyName) => assetUrl(`/models/enemies/${enemy}.glb`);

/** A small 3D model. It is a button that opens the large one. */
export function EnemyModel({ enemy }: { enemy: EnemyName }) {
  const { enemies, ui } = useMessages();
  const { canvas, status } = useModelViewer(urlOf(enemy), {
    isPaused: modelOpen.value,
  });
  return (
    <button
      type="button"
      class={`${styles.preview} ${styles.button}`}
      data-status={status}
      hidden={status === 'failed'}
      aria-label={fill(ui.showModel, { enemy: enemies[enemy] })}
      onClick={() => openModel(enemy)}
    >
      <canvas ref={canvas} />
    </button>
  );
}

/** Takes the place of the small model, so the other data does not move. */
export function NoEnemyModel() {
  const { ui } = useMessages();
  return <p class={`${styles.preview} ${styles.empty}`}>{ui.noModel}</p>;
}

export function EnemyModelDialog() {
  const { enemies } = useMessages();
  const enemy = modelEnemy.value;
  if (!enemy) return null;
  return (
    <Dialog open={modelOpen} label={enemies[enemy]} class={styles.dialog}>
      <Window title={enemies[enemy]} class={styles.window}>
        <LargeModel
          url={urlOf(enemy)}
          name={enemies[enemy]}
          isAnimated
          onClose={() => {
            modelOpen.value = false;
          }}
        />
      </Window>
    </Dialog>
  );
}

interface LargeModelProps {
  url: string;
  name: string;
  isAnimated?: boolean;
  onClose?: () => void;
}

/** A 3D model that the user can turn and enlarge. */
export function LargeModel({
  url,
  name,
  isAnimated,
  onClose,
}: LargeModelProps) {
  const { ui } = useMessages();
  const { canvas, viewer, status, isPlaying, setPlaying } = useModelViewer(
    url,
    { isInteractive: true },
  );
  const rotate = (left: number, up = 0) =>
    viewer?.rotate(left * ROTATION_STEP, up * ROTATION_STEP);
  const zoomIn = () => viewer?.zoom(ZOOM_STEP);
  const zoomOut = () => viewer?.zoom(1 / ZOOM_STEP);
  const reset = () => viewer?.reset();
  const keys: Record<string, () => void> = {
    ArrowLeft: () => rotate(1),
    ArrowRight: () => rotate(-1),
    ArrowUp: () => rotate(0, 1),
    ArrowDown: () => rotate(0, -1),
    '+': zoomIn,
    '=': zoomIn,
    '-': zoomOut,
    '0': reset,
  };
  const buttons = [
    { icon: styles.rotateLeft, label: ui.rotateLeft, action: keys.ArrowLeft },
    {
      icon: styles.rotateRight,
      label: ui.rotateRight,
      action: keys.ArrowRight,
    },
    { icon: styles.zoomOut, label: ui.zoomOut, action: zoomOut },
    { icon: styles.zoomIn, label: ui.zoomIn, action: zoomIn },
    ...(isAnimated
      ? [
          {
            icon: isPlaying ? styles.pause : styles.play,
            label: isPlaying ? ui.pause : ui.play,
            action: () => setPlaying(!isPlaying),
          },
        ]
      : []),
    { icon: styles.reset, label: ui.resetView, action: reset },
  ];
  return (
    <fieldset
      aria-label={ui.modelControls}
      class={styles.content}
      onKeyDown={(event) => {
        const action = keys[event.key];
        if (!action || event.metaKey || event.ctrlKey || event.altKey) return;
        event.preventDefault();
        action();
      }}
    >
      <div class={styles.stage} data-status={status}>
        <canvas
          ref={canvas}
          role="img"
          aria-label={fill(ui.modelOf, { enemy: name })}
        />
        <p role="status" class={styles.message}>
          {status === 'loading' && ui.modelLoading}
          {status === 'failed' && ui.modelError}
        </p>
      </div>
      <p class={`${styles.hint} for-mouse`}>{ui.modelHintMouse}</p>
      <p class={`${styles.hint} for-touch`}>{ui.modelHintTouch}</p>
      <div class={styles.controls}>
        {buttons.map(({ icon, label, action }) => (
          <button
            key={label}
            type="button"
            class={`button ${styles.control} ${icon}`}
            aria-label={label}
            title={label}
            disabled={status !== 'ready'}
            onClick={action}
          />
        ))}
        {onClose && (
          <button
            type="button"
            autofocus
            class={`button ${styles.close}`}
            onClick={onClose}
          >
            {ui.close}
          </button>
        )}
      </div>
    </fieldset>
  );
}
