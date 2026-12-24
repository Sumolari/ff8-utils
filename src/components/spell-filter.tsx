import { Fragment } from 'preact';
import { useRef } from 'preact/hooks';
import { ALL_SPELLS } from '@/logic/spells';
import type { SpellName } from '@/models/spell';
import {
  hiddenSpells,
  hideAllSpells,
  setHidden,
  showAllSpells,
  visibleCount,
} from '@/state/store';
import { useMessages } from './messages-context';
import styles from './spell-filter.module.css';
import tooltip from './tooltip.module.css';
import { useAlphabeticalSpells } from './use-alphabetical-spells';

export function SpellFilter() {
  const { notes, spells, ui } = useMessages();
  const noteOf = (spell: SpellName) =>
    (notes as Partial<Record<SpellName, string>>)[spell];
  const names = useAlphabeticalSpells();
  const { onPaint, onEnter, onToggle } = usePaint();
  return (
    <section class={styles.filter}>
      <div class={styles.actions}>
        <h3>{ui.filter}</h3>
        <span aria-live="polite" class={styles.total}>
          <span class={styles.count}>
            {visibleCount.value}/{ALL_SPELLS.length}
          </span>
        </span>
        <button type="button" class="button" onClick={showAllSpells}>
          {ui.all}
        </button>
        <button type="button" class="button" onClick={hideAllSpells}>
          {ui.none}
        </button>
      </div>
      <p class={`${styles.hint} for-mouse`}>{ui.filterHintMouse}</p>
      <p class={`${styles.hint} for-touch`}>{ui.filterHintTouch}</p>
      <div class={styles.spells}>
        {names.map((spell) => (
          <Fragment key={spell}>
            <label
              class={styles.spell}
              onPointerDown={(event) => onPaint(event, spell)}
              onPointerEnter={() => onEnter(spell)}
            >
              <input
                type="checkbox"
                checked={!hiddenSpells.value.has(spell)}
                aria-describedby={noteOf(spell) && `note-${spell}`}
                onClick={(event) => onToggle(event, spell)}
              />
              <span class={styles.name}>{spells[spell]}</span>
            </label>
            {noteOf(spell) && (
              <span
                role="tooltip"
                id={`note-${spell}`}
                class={`${tooltip.tooltip} ${styles.note}`}
              >
                {noteOf(spell)}
              </span>
            )}
          </Fragment>
        ))}
      </div>
    </section>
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
