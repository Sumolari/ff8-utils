import { itemDetail } from '@/state/store';
import { DetailSheet } from '../detail-sheet';
import { ItemDetails } from '../item-panel';
import { useMessages } from '../messages-context';

export { ItemListPage as Content } from '../item-list-page';

export function Details() {
  const { itemTexts } = useMessages();
  return (
    <DetailSheet detail={itemDetail} title={itemTexts.item}>
      {(item) => <ItemDetails key={item} id={item} />}
    </DetailSheet>
  );
}
