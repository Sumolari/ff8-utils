import { fill } from '@/i18n/format';
import type { EnemyName } from '@/logic/enemies';
import { futureEnemies, isEnemyHidden } from '@/state/store';
import { useMessages } from './messages-context';

/** The name of an enemy, or a bar if the name is a spoiler. */
export function EnemyLabel({ enemy }: { enemy: EnemyName }) {
  const { enemies } = useMessages();
  if (!isEnemyHidden(enemy)) return <>{enemies[enemy]}</>;
  return <HiddenEnemy number={futureEnemies.value.indexOf(enemy) + 1} />;
}

export function HiddenEnemy({ number }: { number: number }) {
  const { ui } = useMessages();
  return (
    <>
      <span class="visually-hidden">{fill(ui.hiddenEnemy, { number })}</span>
      <span class="hidden-name" />
    </>
  );
}
