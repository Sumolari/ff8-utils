import { Fragment } from 'preact';
import { useRef } from 'preact/hooks';
import { SPELL_ABILITIES, SPELL_SOURCES } from '@/logic/spell-sources';
import { ALL_SPELLS } from '@/logic/spells';
import type { SpellName } from '@/models/spell';
import {
  countedSources,
  hiddenSpells,
  hideAllSpells,
  setCounted,
  setHidden,
  setSkipped,
  showAllSpells,
  skippedAbilities,
  visibleCount,
} from '@/state/store';
import { ItemIcon } from './item-icon';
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
    <section class={styles.filter} aria-labelledby="spell-filter">
      <Heading
        id="spell-filter"
        title={ui.spells}
        count={visibleCount.value}
        total={ALL_SPELLS.length}
        onAll={showAllSpells}
        onNone={hideAllSpells}
      />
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

/** The ways to get a spell that make it available. */
export function SourceFilter() {
  const { ui } = useMessages();
  return (
    <section class={styles.filter}>
      <h3>{ui.sources}</h3>
      <p class={styles.hint}>{ui.sourcesHint}</p>
      <div class={styles.sources}>
        {SPELL_SOURCES.map((source) => (
          <label key={source} class={styles.spell}>
            <input
              type="checkbox"
              checked={countedSources.value.has(source)}
              onChange={({ currentTarget }) =>
                setCounted(source, currentTarget.checked)
              }
            />
            <ItemIcon name={source} />
            {ui.sourceNames[source]}
          </label>
        ))}
      </div>
    </section>
  );
}

/** The refinement abilities that make a spell available. */
export function RefinementFilter() {
  const { abilities, ui } = useMessages();
  const skipped = skippedAbilities.value;
  const isUsed =
    countedSources.value.has('refine') || countedSources.value.has('card');
  return (
    <fieldset
      class={`${styles.filter} ${styles.refinements}`}
      disabled={!isUsed}
      aria-labelledby="refinement-filter"
    >
      <Heading
        id="refinement-filter"
        title={ui.refineAbilities}
        count={SPELL_ABILITIES.length - skipped.size}
        total={SPELL_ABILITIES.length}
        onAll={() => setSkipped(SPELL_ABILITIES, false)}
        onNone={() => setSkipped(SPELL_ABILITIES, true)}
      />
      <p class={styles.hint}>{ui.refineAbilitiesHint}</p>
      <div class={styles.spells}>
        {SPELL_ABILITIES.map((id) => (
          <label key={id} class={styles.spell}>
            <input
              type="checkbox"
              checked={!skipped.has(id)}
              onChange={({ currentTarget }) =>
                setSkipped([id], !currentTarget.checked)
              }
            />
            <span class={styles.name}>{abilities[id]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface HeadingProps {
  id: string;
  title: string;
  count: number;
  total: number;
  onAll: () => void;
  onNone: () => void;
}

/** The title of a list of boxes, with the number of selected ones. */
function Heading({ id, title, count, total, onAll, onNone }: HeadingProps) {
  const { ui } = useMessages();
  return (
    <div class={styles.actions}>
      <h3 id={id}>{title}</h3>
      <span aria-live="polite" class={styles.total}>
        <span class={styles.count}>
          {count}/{total}
        </span>
      </span>
      <div class={styles.buttons}>
        <button type="button" class="button" onClick={onAll}>
          {ui.all}
        </button>
        <button type="button" class="button" onClick={onNone}>
          {ui.none}
        </button>
      </div>
    </div>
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
