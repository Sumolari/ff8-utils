import { enemyDetail } from '@/state/store';
import { DetailSheet } from '../detail-sheet';
import { EnemyDetails } from '../enemy-panel';
import { useMessages } from '../messages-context';

export { EnemyListPage as Content } from '../enemy-list-page';

export function Details() {
  const { ui } = useMessages();
  return (
    <DetailSheet detail={enemyDetail} title={ui.enemy}>
      {(enemy) => <EnemyDetails enemy={enemy} />}
    </DetailSheet>
  );
}
