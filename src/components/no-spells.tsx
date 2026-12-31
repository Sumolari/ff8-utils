import type { SpellName } from '@/models/spell';
import {
  isListed,
  spellFilter,
  spellFilterOpen,
  visibleCount,
} from '@/state/store';
import { useMessages } from './messages-context';
import styles from './no-spells.module.css';

/** Tells why the filters hide all the spells of a table. */
export function NoSpells({ spells }: { spells: readonly SpellName[] }) {
  const { ui } = useMessages();
  if (visibleCount.value === 0)
    return (
      <div class={styles.message}>
        <p>{ui.noSpells}</p>
        <button
          type="button"
          class="button"
          onClick={() => {
            spellFilterOpen.value = true;
          }}
        >
          {ui.filter}
        </button>
      </div>
    );
  if (spellFilter.value === 'all' || spells.some(isListed)) return null;
  return (
    <div class={styles.message}>
      <p>{ui.noneAvailable}</p>
      <button
        type="button"
        class="button"
        onClick={() => {
          spellFilter.value = 'all';
        }}
      >
        {ui.showAll}
      </button>
    </div>
  );
}
