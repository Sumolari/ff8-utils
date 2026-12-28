import { cardDetail } from '@/state/store';
import { CardDetails } from '../card-panel';
import { DetailSheet } from '../detail-sheet';
import { useMessages } from '../messages-context';

export { CardListPage as Content } from '../card-list-page';

export function Details() {
  const { cardTexts } = useMessages();
  return (
    <DetailSheet detail={cardDetail} title={cardTexts.card}>
      {(card) => <CardDetails key={card} id={card} />}
    </DetailSheet>
  );
}
