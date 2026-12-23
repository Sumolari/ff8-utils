import { useRef } from 'preact/hooks';
import { ALL_SPELLS } from '@/logic/spells';
import type { SpellName } from '@/models/spell';
import {
  filterOpen,
  hiddenSpells,
  hideAllSpells,
  setHidden,
  showAllSpells,
  visibleCount,
} from '@/state/store';
import { Dialog } from './dialog';
import { useMessages } from './messages-context';
import styles from './spell-filter.module.css';
import { useAlphabeticalSpells } from './use-alphabetical-spells';
import { Window } from './window';

export function SpellCount() {
  return (
    <span class={styles.count}>
      {visibleCount.value}/{ALL_SPELLS.length}
    </span>
  );
}

export function SpellFilter() {
  const { spells, ui } = useMessages();
  const names = useAlphabeticalSpells();
  const { onPaint, onEnter, onToggle } = usePaint();
  if (!filterOpen.value) return null;

  return (
    <Dialog open={filterOpen} label={ui.filter} class={styles.dialog}>
      <Window title={ui.filter} class={styles.window}>
        <div class={styles.actions}>
          <span aria-live="polite" class={styles.total}>
            <SpellCount />
          </span>
          <button type="button" class="button" onClick={showAllSpells}>
            {ui.all}
          </button>
          <button type="button" class="button" onClick={hideAllSpells}>
            {ui.none}
          </button>
          <button
            type="button"
            class="button button-main"
            onClick={() => {
              filterOpen.value = false;
            }}
          >
            {ui.close}
          </button>
        </div>
        <p class={`${styles.hint} for-mouse`}>{ui.filterHintMouse}</p>
        <p class={`${styles.hint} for-touch`}>{ui.filterHintTouch}</p>
        <div class={styles.scroller} data-scroll="y">
          <div class={styles.spells}>
            {names.map((spell) => (
              <label
                key={spell}
                class={styles.spell}
                onPointerDown={(event) => onPaint(event, spell)}
                onPointerEnter={() => onEnter(spell)}
              >
                <input
                  type="checkbox"
                  checked={!hiddenSpells.value.has(spell)}
                  onClick={(event) => onToggle(event, spell)}
                />
                <span class={styles.name}>{spells[spell]}</span>
              </label>
            ))}
          </div>
        </div>
      </Window>
    </Dialog>
  );
}

/** The mouse can change several spells: it gives the state of the first one to the others. */
const usePaint = () => {
  const brush = useRef<boolean | null>(null);
  const isPainted = useRef(false);

  const onPaint = (event: PointerEvent, spell: SpellName) => {
    isPainted.current = event.pointerType === 'mouse' && event.button === 0;
    if (!isPainted.current) return;
    brush.current = !hiddenSpells.value.has(spell);
    setHidden(spell, brush.current);
    addEventListener(
      'pointerup',
      () => {
        brush.current = null;
      },
      { once: true },
    );
  };
  const onEnter = (spell: SpellName) => {
    if (brush.current !== null) setHidden(spell, brush.current);
  };
  const onToggle = (event: MouseEvent, spell: SpellName) => {
    // The mouse changed the spell when its button went down.
    if (isPainted.current) event.preventDefault();
    else setHidden(spell, !hiddenSpells.value.has(spell));
    isPainted.current = false;
  };
  return { onPaint, onEnter, onToggle };
};
