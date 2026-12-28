import { zoneDetail } from '@/state/store';
import { DetailSheet } from '../detail-sheet';
import { useMessages } from '../messages-context';
import { ZoneDetails } from '../zone-panel';

export { ZoneListPage as Content } from '../zone-list-page';

export function Details() {
  const { zoneTexts } = useMessages();
  return (
    <DetailSheet detail={zoneDetail} title={zoneTexts.zone}>
      {(zone) => <ZoneDetails key={zone} id={zone} />}
    </DetailSheet>
  );
}
