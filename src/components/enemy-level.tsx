import { useId } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { type EnemyName, levelsOf } from '@/logic/enemies';
import { enemyLevels, enemyLevelsForAnyParty, situation } from '@/state/store';
import styles from './detail-panel.module.css';
import { InfoTip } from './info-tip';
import { useFormats, useMessages } from './messages-context';

/** How the game selects the level of the enemy. */
function useLevelHint(enemy: EnemyName) {
  const { ui } = useMessages();
  const { formatOptions } = useFormats();
  const levels = enemyLevels(enemy);
  const [from] = levels;
  const to = Math.max(...levels);
  if (from === to) {
    const isAlways =
      levelsOf(enemy, { story: Infinity, average: null }).length === 1;
    const isForAnyParty = enemyLevelsForAnyParty(enemy).length === 1;
    const text = isAlways
      ? ui.levelFixed
      : isForAnyParty
        ? ui.levelFixedInStory
        : ui.levelFixedForParty;
    return fill(text, { level: to });
  }
  if (situation.value.average === null) return ui.levelWithoutParty;
  const isRange = to - from + 1 === levels.length;
  const text =
    levels.length === 2
      ? ui.levelEither
      : isRange
        ? ui.levelRandom
        : ui.levelOptions;
  return `${fill(text, { from, to, levels: formatOptions(levels) })} ${fill(ui.levelOfStats, { level: to })}`;
}

interface Props {
  enemy: EnemyName;
  /** The level is in the list of stats, and not next to the name. */
  isInStats?: true;
}

/** Without the levels of the party, only the highest level is important. The stats are for that level. */
export function EnemyLevel({ enemy, isInStats }: Props) {
  const { ui } = useMessages();
  const id = useId();
  const hint = useLevelHint(enemy);
  const levels = enemyLevels(enemy);
  const from = levels[0];
  const to = Math.max(...levels);
  const hasRange = situation.value.average !== null && from !== to;
  const level = (
    <InfoTip id={id} text={hint} class={styles.levelTip}>
      <span>{ui.levelShort}</span>{' '}
      <span class={styles.value}>
        {hasRange && `${from}${levels.length === 2 ? '/' : '–'}`}
        {to}
      </span>
    </InfoTip>
  );
  return isInStats ? (
    <li class={styles.level}>{level}</li>
  ) : (
    <div class={styles.level}>{level}</div>
  );
}
