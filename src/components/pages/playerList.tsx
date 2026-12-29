import { playerDetail } from '@/state/store';
import { DetailSheet } from '../detail-sheet';
import { useMessages } from '../messages-context';
import { PlayerDetails } from '../player-panel';

export { PlayerListPage as Content } from '../player-list-page';

export function Details() {
  const { mentionTexts } = useMessages();
  return (
    <DetailSheet detail={playerDetail} title={mentionTexts.player}>
      {(player) => <PlayerDetails key={player} number={player} />}
    </DetailSheet>
  );
}
