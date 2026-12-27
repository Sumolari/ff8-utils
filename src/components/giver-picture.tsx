import type { RefObject } from 'preact';
import { fill } from '@/i18n/format';
import { type CardPlayer, PLAYER_MODELS } from '@/logic/card-players';
import { GIVER_MODELS, type Gift } from '@/logic/items';
import { openPlayerModel } from '@/state/store';
import { characterModelUrl } from './character-model';
import styles from './giver-picture.module.css';
import { ItemIcon } from './item-icon';
import { useMessages } from './messages-context';
import { usePlayerTexts } from './player-name';
import { Portrait } from './portrait';
import { useModelPrefetch } from './use-model-prefetch';

const COLUMNS = 12;

/** The head of the character that gives an item, or a mark for a place. The name is next to it. */
export function GiverPicture({ gift: { character, model } }: { gift: Gift }) {
  const head = useModelPrefetch<HTMLSpanElement>(
    model && characterModelUrl(model),
  );
  if (character) return <Portrait name={character} class={styles.portrait} />;
  if (!model) return <i aria-hidden="true" class={styles.mark} />;
  return (
    <Head
      index={GIVER_MODELS.indexOf(model)}
      sheet="givers"
      elementRef={head}
    />
  );
}

interface PlayerProps {
  player: CardPlayer;
  isHidden?: boolean;
  /** The list has many players, so the keys do not stop at their pictures. The details have the same button. */
  isInList?: boolean;
  /** Only the picture, for example in a different button. */
  isPlain?: boolean;
}

/** The head of a card player. It opens the 3D model, if the disc has one. */
export function PlayerPicture({
  player,
  isHidden,
  isInList,
  isPlain,
}: PlayerProps) {
  const { ui } = useMessages();
  const { titleOf } = usePlayerTexts();
  const { model, number } = player;
  const button = useModelPrefetch<HTMLButtonElement>(
    model && !isHidden && !isPlain ? characterModelUrl(model) : undefined,
  );
  if (isHidden || !model)
    return (
      <span aria-hidden="true" class={styles.unknown}>
        <ItemIcon name="play" />
      </span>
    );
  const head = <Head index={PLAYER_MODELS.indexOf(model)} sheet="players" />;
  if (isPlain) return head;
  return (
    <button
      ref={button}
      type="button"
      class={styles.button}
      tabIndex={isInList ? -1 : undefined}
      aria-haspopup="dialog"
      aria-label={fill(ui.showModel, { enemy: titleOf(player) })}
      onClick={(event) => {
        // The row of a list does not change its selection.
        event.stopPropagation();
        openPlayerModel(number);
      }}
    >
      {head}
    </button>
  );
}

interface HeadProps {
  index: number;
  sheet: 'givers' | 'players';
  elementRef?: RefObject<HTMLSpanElement | null>;
}

function Head({ index, sheet, elementRef }: HeadProps) {
  return (
    <span
      ref={elementRef}
      aria-hidden="true"
      class={styles.head}
      data-sheet={sheet}
      style={{
        '--column': index % COLUMNS,
        '--row': Math.floor(index / COLUMNS),
      }}
    />
  );
}
