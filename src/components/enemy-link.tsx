import type { ComponentChildren } from 'preact';
import { useId, useRef } from 'preact/hooks';
import { PATHS } from '@/i18n/routes';
import { ENEMIES, type EnemyName } from '@/logic/enemies';
import { isEnemyHidden, revealEnemy } from '@/state/store';
import styles from './detail-panel.module.css';
import { EncounterIcon } from './encounter-icon';
import { EnemyLabel } from './enemy-label';
import { EnemyThumbnail } from './enemy-thumbnail';
import { InfoTip } from './info-tip';
import { usePage } from './messages-context';

interface Props {
  enemy: EnemyName;
  /** A text below the name. */
  children?: ComponentChildren;
}

function EnemyEntry({ enemy, children }: Props) {
  const { language, messages } = usePage();
  const id = useId();
  const isRevealed = useRef(false);
  const name = (
    <span class={styles.link}>
      <EnemyLabel enemy={enemy} />
    </span>
  );
  if (isEnemyHidden(enemy))
    return (
      <InfoTip
        id={id}
        text={messages.ui.revealEnemy}
        class={styles.source}
        onSelect={() => {
          isRevealed.current = true;
          revealEnemy(enemy);
        }}
      >
        <span class={styles.entryText}>
          {name}
          {children}
        </span>
      </InfoTip>
    );
  return (
    <a
      // The link replaces the button that had the focus.
      ref={(link) => {
        if (!link || !isRevealed.current) return;
        isRevealed.current = false;
        link.focus();
      }}
      class={styles.source}
      href={`${PATHS[language].enemyList}#${enemy}`}
    >
      <EnemyThumbnail enemy={enemy} />
      <span class={styles.entryText}>
        {name}
        {children}
      </span>
    </a>
  );
}

interface ListProps {
  enemies: EnemyName[];
  noteOf?: (enemy: EnemyName) => string;
}

/** Enemies with links to their details. */
export function EnemyLinks({ enemies, noteOf }: ListProps) {
  const hasIcons = enemies.some((enemy) => ENEMIES[enemy].encounter);
  return (
    <ul class={styles.sources} data-icons={hasIcons || undefined}>
      {enemies.map((enemy) => (
        <li key={enemy}>
          <EncounterIcon enemy={enemy} />
          <EnemyEntry enemy={enemy}>
            {noteOf && <small class={styles.note}>{noteOf(enemy)}</small>}
          </EnemyEntry>
        </li>
      ))}
    </ul>
  );
}
