import { useId } from 'preact/hooks';
import { ENEMIES, type EnemyName } from '@/logic/enemies';
import styles from './encounter-icon.module.css';
import { InfoTip } from './info-tip';
import { useMessages } from './messages-context';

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
