import { playerOf } from '@/logic/card-players';
import { modelPlayer, playerModelOpen } from '@/state/store';
import { characterModelUrl } from './character-model';
import { DialogWindow } from './dialog-window';
import { LargeModel } from './enemy-model';
import styles from './enemy-model.module.css';
import { usePlayerTexts } from './player-name';

/** The 3D model of a card player, which the user can turn and enlarge. */
export function PlayerModelDialog() {
  const { nameOf, titleOf } = usePlayerTexts();
  if (modelPlayer.value === null) return null;
  const player = playerOf(modelPlayer.value);
  const title = titleOf(player);
  return (
    <DialogWindow
      open={playerModelOpen}
      title={nameOf(player)}
      label={title}
      class={styles.dialog}
    >
      <LargeModel
        url={characterModelUrl(player.model as string)}
        name={title}
        hasClose
      />
    </DialogWindow>
  );
}
