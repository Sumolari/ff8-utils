import { useComputed } from '@preact/signals';
import { ABILITY_FILTERS, filterAbilities } from '@/logic/availability';
import {
  type Ability,
  abilitiesByKind,
  learnersOf,
  teachersOf,
} from '@/logic/guardian-forces';
import {
  abilityDetail,
  abilityFilter,
  abilitySort,
  isAbilityAvailable,
  layout,
  storyPoint,
} from '@/state/store';
import { ABILITY_ICONS } from './ability-name';
import { AbilityPanel } from './ability-panel';
import { FilterTabs } from './filter-tabs';
import { HoverTip } from './hover-tip';
import { ItemIcon } from './item-icon';
import styles from './item-list-page.module.css';
import { useMessages } from './messages-context';
import tableStyles from './places-table.module.css';
import pageStyles from './table-page.module.css';
import { useRevealLocked } from './use-reveal-locked';
import { Window } from './window';

export function AbilityListPage() {
  const { gfTexts, pages } = useMessages();
  return (
    <main class={pageStyles.page} data-details="long">
      <Window title={pages.abilityList} class={pageStyles.list}>
        <FilterTabs
          filters={ABILITY_FILTERS}
          selected={abilityFilter}
          names={gfTexts.filters}
          countOf={(filter) => filterAbilities(filter, storyPoint.value).length}
        />
        <AbilityTable />
      </Window>
      <Window title={gfTexts.ability} class={pageStyles.panel}>
        <AbilityPanel />
      </Window>
    </main>
  );
}

/** The abilities are in groups, or in the order of their points. */
function AbilityTable() {
  const { gfTexts } = useMessages();
  const ref = useRevealLocked<number, HTMLTableElement>(abilityDetail);
  const filter = abilityFilter.value;
  const isSorted = abilitySort.sorted.value !== null;
  const abilities = filterAbilities(filter, storyPoint.value);
  const groups = isSorted
    ? [
        {
          kind: null,
          entries: abilities.toSorted((a, b) => b.points - a.points),
        },
      ]
    : abilitiesByKind(abilities);
  return (
    <div key={filter} class={tableStyles.scroller} data-scroll="y">
      <table ref={ref} class={`${tableStyles.table} ${styles.table}`}>
        <thead>
          <tr>
            <th scope="col">{gfTexts.ability}</th>
            <th
              scope="col"
              data-sorted={isSorted || undefined}
              aria-sort={isSorted ? 'descending' : undefined}
            >
              <button
                type="button"
                title={gfTexts.sortByPoints}
                onClick={() => abilitySort.toggle('points')}
              >
                {gfTexts.points}
              </button>
            </th>
            <th scope="col">{gfTexts.ways}</th>
          </tr>
        </thead>
        {groups.map(({ kind, entries }) => (
          <tbody key={kind ?? 'all'}>
            {kind && (
              <tr class={tableStyles.area}>
                <th scope="rowgroup" colSpan={3}>
                  {gfTexts.kinds[kind]} <small>{entries.length}</small>
                </th>
              </tr>
            )}
            {entries.map((ability) => (
              <AbilityRow key={ability.id} ability={ability} />
            ))}
          </tbody>
        ))}
      </table>
      {!abilities.length && (
        <p role="status" class="empty">
          {gfTexts.noAbilities}
        </p>
      )}
    </div>
  );
}

function AbilityRow({ ability }: { ability: Ability }) {
  const { abilities, abilityDescriptions, gfTexts } = useMessages();
  const { id, kind, points } = ability;
  const isSelected = useComputed(() => abilityDetail.shown.value === id).value;
  const isLocked = useComputed(() => abilityDetail.locked.value === id).value;
  const ways = [
    learnersOf(id).length > 0 && ('gf' as const),
    teachersOf(id).length > 0 && ('gfAbility' as const),
  ];
  return (
    <tr
      data-name={id}
      data-dim={!isAbilityAvailable(id) || undefined}
      data-selected={isSelected || undefined}
      onClick={() => abilityDetail.toggleLock(id)}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') abilityDetail.preview(id);
      }}
    >
      <th scope="row">
        <button
          type="button"
          aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        >
          <ItemIcon name={ABILITY_ICONS[kind]} />
          <span class={styles.name}>
            {abilities[id]}
            <small>{abilityDescriptions[id]}</small>
          </span>
        </button>
      </th>
      <td data-column="price">{points}</td>
      <td data-column="ways">
        <span class={styles.ways}>
          {ways.map((way, index) =>
            way ? (
              <HoverTip key={way} text={gfTexts.learnWays[way]}>
                <ItemIcon name={way} />
              </HoverTip>
            ) : (
              <i key={index ? 'item' : 'gf'} />
            ),
          )}
        </span>
      </td>
    </tr>
  );
}
