import { fill } from '@/i18n/format';
import { assetUrl } from '@/logic/asset-url';
import { modelPath } from '@/logic/edition';
import type { GfName } from '@/logic/guardian-forces';
import { gfModelOpen, modelGf, openGfModel } from '@/state/store';
import { DialogWindow } from './dialog-window';
import { LargeModel } from './enemy-model';
import modelStyles from './enemy-model.module.css';
import styles from './gf-panel.module.css';
import { useMessages } from './messages-context';
import { useModelViewer } from './use-model-viewer';

const urlOf = (model: string) => assetUrl(modelPath(model));

/** Returns a function that gives the name of a model. The two brothers are also two enemies. */
const useModelName = () => {
  const { enemies, guardianForces } = useMessages();
  return (gf: GfName, model: string) =>
    gf === 'brothers'
      ? enemies[model.split('/')[1] as keyof typeof enemies]
      : guardianForces[gf];
};

/** A 3D model of a Guardian Force. It is a button that opens the large one. */
export function GfModel({ gf, model }: { gf: GfName; model: string }) {
  const { ui } = useMessages();
  const nameOf = useModelName();
  const { canvas, status } = useModelViewer(urlOf(model), {
    isPaused: gfModelOpen.value,
  });
  return (
    <button
      type="button"
      class={`${modelStyles.preview} ${modelStyles.button} ${styles.model}`}
      data-status={status}
      hidden={status === 'failed'}
      aria-haspopup="dialog"
      aria-label={fill(ui.showModel, { enemy: nameOf(gf, model) })}
      onClick={() => openGfModel(gf, model)}
    >
      <canvas ref={canvas} />
    </button>
  );
}

export function GfModelDialog() {
  const nameOf = useModelName();
  if (!modelGf.value) return null;
  const { gf, model } = modelGf.value;
  const name = nameOf(gf, model);
  return (
    <DialogWindow open={gfModelOpen} title={name} class={modelStyles.dialog}>
      <LargeModel url={urlOf(model)} name={name} isAnimated hasClose />
    </DialogWindow>
  );
}
