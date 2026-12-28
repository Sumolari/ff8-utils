import { abilityDetail } from '@/state/store';
import { AbilityDetails } from '../ability-panel';
import { DetailSheet } from '../detail-sheet';
import { useMessages } from '../messages-context';

export { AbilityListPage as Content } from '../ability-list-page';

export function Details() {
  const { gfTexts } = useMessages();
  return (
    <DetailSheet detail={abilityDetail} title={gfTexts.ability}>
      {(ability) => <AbilityDetails key={ability} id={ability} />}
    </DetailSheet>
  );
}
