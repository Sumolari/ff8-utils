'use client';

import { Tooltip } from '@nextui-org/react';
import {
  Table,
  TableBody,
  TableColumn,
  TableHeader,
  TableRow,
} from '@nextui-org/table';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import {
  useMaxStatValueForSpellSelection,
  useSortedSpellSelection,
} from '@/context/SpellSelectionContext';
import { isJunctionableToStat, type SpellName } from '@/models/spell';
import type { Stat } from '@/models/stat';
import { getSpellCell, type SPELL_COLUMN_KEY } from './getSpellCell';

export default function BestSpellTable({
  disallowedSpells,
  stat,
  getTrailingNode,
}: {
  disallowedSpells: Set<SpellName>;
  stat: Stat;
  getTrailingNode?: (params: {
    spell: SpellName;
    columnKey: typeof SPELL_COLUMN_KEY | Stat;
  }) => ReactNode;
}) {
  const t = useTranslations();

  const sortedItems = useSortedSpellSelection({
    disallowedSpells,
    sortDescriptor: {
      column: stat,
      direction: 'descending',
    },
    t,
  }).filter(({ stats }) => isJunctionableToStat({ spell: stats, stat }));

  const maxStats = useMaxStatValueForSpellSelection();

  return (
    <Table
      aria-label={`${t('BestJunctionsTable.title')}: ${t(`Stats.${stat}.full`)}`}
      removeWrapper
      isStriped
      isHeaderSticky
      fullWidth={false}
    >
      <TableHeader>
        <TableColumn key={stat} className="uppercase">
          <Tooltip content={t(`Stats.${stat}.full`)} showArrow as="span">
            <span>{t(`Stats.${stat}.short`)}</span>
          </Tooltip>
        </TableColumn>
      </TableHeader>
      <TableBody items={sortedItems}>
        {({ name, stats }) => (
          <TableRow key={name}>
            {(columnKey) =>
              getSpellCell({
                columnKey: columnKey as typeof SPELL_COLUMN_KEY | Stat,
                maxStats,
                name,
                showName: true,
                spellStats: stats,
                t,
                trailingNode: getTrailingNode?.({
                  spell: name,
                  columnKey: columnKey as typeof SPELL_COLUMN_KEY | Stat,
                }),
              })
            }
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
