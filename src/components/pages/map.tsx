import { mapDetail } from '@/state/store';
import { DetailSheet } from '../detail-sheet';
import { MapEntryDetails } from '../map-page';
import { useMessages } from '../messages-context';

export { MapPage as Content } from '../map-page';

export function Details() {
  const { zoneTexts } = useMessages();
  return (
    <DetailSheet detail={mapDetail} title={zoneTexts.selection}>
      {(name) => <MapEntryDetails key={name} name={name} />}
    </DetailSheet>
  );
}
