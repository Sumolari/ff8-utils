import { useId } from 'preact/hooks';
import { ENEMIES, type EnemyName } from '@/logic/enemies';
import styles from './encounter-icon.module.css';
import { InfoTip } from './info-tip';
import { useMessages } from './messages-context';

type Encounter = NonNullable<(typeof ENEMIES)[EnemyName]['encounter']>;

/** Only the icon, next to its name. */
export function EncounterMark({ type }: { type: Encounter }) {
  return <i aria-hidden="true" class={`${styles.encounter} ${styles[type]}`} />;
}

/** Shows that the player cannot always find an enemy, and why. */
export function EncounterIcon({ enemy }: { enemy: EnemyName }) {
  const { encounters } = useMessages();
  const id = useId();
  const type = ENEMIES[enemy].encounter;
  if (!type) return null;
  const { name, hint } = encounters[type];
  return (
    <InfoTip
      id={id}
      label={name}
      text={hint}
      class={`${styles.encounter} ${styles[type]}`}
    />
  );
}
