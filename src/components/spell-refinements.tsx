import type { Refinement } from '@/logic/items';
import {
  cardsForSpell,
  refinedIntoSpell,
  type SpellSource,
} from '@/logic/spell-sources';
import type { SpellName } from '@/models/spell';
import { isCardUseful, isRefinable } from '@/state/store';
import detailStyles from './detail-panel.module.css';
import { RefinementList } from './item-panel';
import { useMessages } from './messages-context';
import { SourceTitle } from './source-title';

/** The things that change into the spell, and the cards that change into these things. */
export function SpellRefinements({ spell }: { spell: SpellName }) {
  const { ui } = useMessages();
  return (
    <>
      <Refinements
        icon="refine"
        title={ui.refineFrom}
        list={refinedIntoSpell(spell)}
        isNow={isRefinable.value}
      />
      <Refinements
        icon="card"
        title={ui.refineFromCards}
        list={cardsForSpell(spell)}
        isNow={(card) => isCardUseful(spell, card)}
      />
    </>
  );
}

interface Props {
  icon: SpellSource;
  title: string;
  list: Refinement[];
  isNow: (entry: Refinement) => boolean;
}

function Refinements({ icon, title, list, isNow }: Props) {
  const { ui } = useMessages();
  if (!list.length) return null;
  const now = list.filter(isNow);
  const others = list.filter((entry) => !now.includes(entry));
  return (
    <div class={detailStyles.refinements}>
      <SourceTitle icon={icon} title={title} count={now.length} />
      {now.length ? <RefinementList list={now} /> : <p>{ui.noRefinement}</p>}
      {others.length > 0 && (
        <div class={detailStyles.past} data-refinements>
          <h5>{ui.notNow}</h5>
          <RefinementList list={others} />
        </div>
      )}
    </div>
  );
}
