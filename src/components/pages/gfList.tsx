import { gfDetail } from '@/state/store';
import { DetailSheet } from '../detail-sheet';
import { GfDetails } from '../gf-panel';
import { useMessages } from '../messages-context';

export { GfListPage as Content } from '../gf-list-page';

export function Details() {
  const { gfTexts } = useMessages();
  return (
    <DetailSheet detail={gfDetail} title={gfTexts.gf}>
      {(gf) => <GfDetails key={gf} name={gf} />}
    </DetailSheet>
  );
}
