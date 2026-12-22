import type { ReactNode } from 'react';
import BestSpellTable from '@/components/spells/BestSpellTable';
import type { SpellName } from '@/models/spell';
import type { Stat } from '@/models/stat';
import type { SPELL_COLUMN_KEY } from './getSpellCell';

export default function BestSpellsTables({
  disallowedSpells,
  getTrailingNode,
  stats,
}: {
  disallowedSpells: Set<SpellName>;
  getTrailingNode?: (params: {
    spell: SpellName;
    columnKey: typeof SPELL_COLUMN_KEY | Stat;
  }) => ReactNode;
  stats: Array<Stat>;
}) {
  const bestSpellsSection = stats.map((stat) => (
    <BestSpellTable
      key={stat}
      stat={stat}
      getTrailingNode={getTrailingNode}
      disallowedSpells={disallowedSpells}
    />
  ));

  return <>{bestSpellsSection}</>;
}
