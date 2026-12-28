import { pointDetail } from '@/state/store';
import { DetailSheet } from '../detail-sheet';
import { useMessages } from '../messages-context';
import { PointDetails } from '../point-panel';

export { PointListPage as Content } from '../point-list-page';

export function Details() {
  const { zoneTexts } = useMessages();
  return (
    <DetailSheet detail={pointDetail} title={zoneTexts.point}>
      {(point) => <PointDetails key={point} id={point} />}
    </DetailSheet>
  );
}
