import { ALL_SPELLS } from '@/logic/spells';
import {
  countSpells,
  SPELL_FILTERS,
  spellFilter,
  spellFilterOpen,
  visibleCount,
} from '@/state/store';
import { FilterTabs } from './filter-tabs';
import { useMessages } from './messages-context';
import { PowerPicker } from './power-picker';
import styles from './spell-filter-bar.module.css';

/** The filter of the tables of spells, and the button for the spells that all the pages show. */
export function SpellFilterBar({ hasTable }: { hasTable: boolean }) {
  const { ui } = useMessages();
  return (
    <div class={styles.bar}>
      <FilterTabs
        filters={SPELL_FILTERS}
        selected={spellFilter}
        names={ui}
        countOf={countSpells}
      />
      {hasTable && <PowerPicker />}
      <button
        type="button"
        class={styles.select}
        aria-haspopup="dialog"
        onClick={() => {
          spellFilterOpen.value = true;
        }}
      >
        {ui.filter}{' '}
        <small>
          {visibleCount.value}/{ALL_SPELLS.length}
        </small>
      </button>
    </div>
  );
}
