import { shopDetail } from '@/state/store';
import { DetailSheet } from '../detail-sheet';
import { useMessages } from '../messages-context';
import { ShopDetails } from '../shop-panel';

export { ShopMatrixPage as Content } from '../shop-matrix-page';

export function Details() {
  const { shopTexts } = useMessages();
  return (
    <DetailSheet detail={shopDetail} title={shopTexts.shop}>
      {(shop) => <ShopDetails key={shop} number={shop} />}
    </DetailSheet>
  );
}
