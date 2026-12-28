import { spellDetail } from '@/state/store';
import { DetailSheet } from '../detail-sheet';
import { useMessages } from '../messages-context';
import { SpellDetails } from '../spell-panel';

export { BestPage as Content } from '../best-page';

export function Details() {
  const { ui } = useMessages();
  return (
    <DetailSheet detail={spellDetail} title={ui.spell}>
      {(spell) => <SpellDetails spell={spell} />}
    </DetailSheet>
  );
}
