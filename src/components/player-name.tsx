import { useId } from 'preact/hooks';
import { fill } from '@/i18n/format';
import type { CardPlayer } from '@/logic/card-players';
import { RANDOM_LEVELS } from '@/logic/cards';
import { HoverTip } from './hover-tip';
import { InfoTip } from './info-tip';
import { useFormats, useMessages } from './messages-context';
import { usePlaceNames } from './place-name';
import styles from './player-name.module.css';

/** Returns the functions that give the names of a player. Many players have no name in the game. */
export const usePlayerTexts = () => {
  const { playerNames, playerTexts } = useMessages();
  const { nameOf: nameOfPlace } = usePlaceNames();
  const nameOf = ({ name, numberInZone }: CardPlayer) => {
    if (name) return (playerNames as Record<string, string>)[name];
    return numberInZone
      ? fill(playerTexts.numbered, { number: numberInZone })
      : playerTexts.player;
  };
  const titleOf = (player: CardPlayer) =>
    fill(playerTexts.title, {
      player: nameOf(player),
      place: nameOfPlace(player.zone),
    });
  return { nameOf, titleOf };
};

/** A box for each level that a player can use. */
export function LevelBoxes({ levels }: { levels: number[] }) {
  const { playerTexts } = useMessages();
  const { formatList } = useFormats();
  return (
    <span class={styles.levels}>
      <span class="visually-hidden">
        {fill(playerTexts.levelList, { levels: formatList(levels) })}
      </span>
      {RANDOM_LEVELS.map((level) => (
        <b
          key={level}
          aria-hidden="true"
          data-on={levels.includes(level) || undefined}
        >
          {level}
        </b>
      ))}
    </span>
  );
}

interface DifficultyProps {
  player: CardPlayer;
  /** In a list, the texts are not buttons, so that the list has few stops for the keys. */
  isInList?: boolean;
}

/** The difficulties of a player. Each one has a text that explains it. */
export function Difficulties({ player, isInList }: DifficultyProps) {
  const { playerTexts } = useMessages();
  const levels = player.difficulties.map(
    (difficulty) => playerTexts.difficulties[difficulty],
  );
  const all = player.isCheater ? [...levels, playerTexts.cheater] : levels;
  return (
    <span class={styles.difficulties}>
      {all.map(({ name, hint }) =>
        isInList ? (
          <HoverTip
            key={name}
            label={`${name}. ${hint}`}
            text={hint}
            class={styles.explained}
          >
            {name}
          </HoverTip>
        ) : (
          <ExplainedName key={name} name={name} hint={hint} />
        ),
      )}
    </span>
  );
}

export function ExplainedName({ name, hint }: { name: string; hint: string }) {
  const id = useId();
  return (
    <InfoTip id={id} text={hint} class={`${styles.explained} ${styles.button}`}>
      {name}
    </InfoTip>
  );
}
