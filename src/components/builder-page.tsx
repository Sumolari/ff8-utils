import { useSignal } from '@preact/signals';
import { fill, slotName } from '@/i18n/format';
import {
  type BuilderTab,
  ELEMENT_SLOTS,
  type Slot,
  STAT_SLOTS,
  STATUS_SLOTS,
} from '@/logic/slots';
import { ElementalStat, StatusStat } from '@/models/stat';
import {
  cancelMove,
  dragging,
  dropTarget,
  held,
  heldFrom,
  isStatic,
  junctions,
  layout,
  releaseAll,
  releaseSlot,
  selectedSlot,
  tab,
  visibleTab,
} from '@/state/store';
import { BuilderHelp } from './builder-help';
import styles from './builder-page.module.css';
import { EffectTotals } from './effect-totals';
import { useMessages } from './messages-context';
import { SlotTile } from './slot-tile';
import { SpellCards } from './spell-cards';
import { SpellFilterBar } from './spell-filter-bar';
import { SpellMatrix } from './spell-matrix';
import { Window } from './window';

export function BuilderPage() {
  const { ui } = useMessages();
  const isSwapped = useSignal(false);
  return (
    <>
      <main class={styles.builder} data-swapped={isSwapped.value || undefined}>
        <div class={styles.junctions}>
          <Window title={ui.stats} class={styles.stats}>
            <Slots slots={STAT_SLOTS} columns={3} />
          </Window>
          <div class={styles.group}>
            <Window title={ui.elements} class={styles.elements}>
              <Slots slots={ELEMENT_SLOTS} columns={5} />
            </Window>
            <Window
              title={ui.elementalDefense}
              class={`${styles.totals} ${styles.elementTotals}`}
            >
              <EffectTotals stat={ElementalStat.def} />
              <button
                type="button"
                class={`button ${styles.swap}`}
                onClick={() => {
                  isSwapped.value = !isSwapped.value;
                }}
              >
                {ui.swapSides}
              </button>
            </Window>
          </div>
          <div class={styles.group}>
            <Window title={ui.status} class={styles.status}>
              <Slots slots={STATUS_SLOTS} columns={5} />
            </Window>
            <Window
              title={ui.statusDefense}
              class={`${styles.totals} ${styles.statusTotals}`}
            >
              <EffectTotals stat={StatusStat.def} />
            </Window>
          </div>
          {layout.value === 'computer' && (
            <div class={styles.footer}>
              <BuilderHelp />
              <PutBackButton />
              <ReleaseAllButton />
            </div>
          )}
        </div>
        <SpellArea />
      </main>
      <div
        data-ghost
        aria-hidden="true"
        class={styles.ghost}
        data-visible={(held.value && dragging.value) || undefined}
      >
        <HeldName />
      </div>
    </>
  );
}

function HeldName() {
  const { spells } = useMessages();
  return held.value && spells[held.value];
}

function Slots({
  slots,
  columns,
}: {
  slots: readonly Slot[];
  columns: number;
}) {
  return (
    <div class={styles.slots} style={{ '--columns': columns }}>
      {slots.map((slot) => (
        <SlotTile key={slot} slot={slot} />
      ))}
    </div>
  );
}

function SpellArea() {
  const { ui } = useMessages();
  const slot = selectedSlot.value;
  const shown = visibleTab.value;
  const isComputer = layout.value === 'computer';
  return (
    <div class={styles.spellArea}>
      <Window title={ui.spells} class={styles.spells}>
        <Toolbar />
        {/* A touch stops when its element leaves the page, so the cards stay during a drag. */}
        {(tab.value === 'spells' || shown === 'spells') && (
          <div class={styles.content} hidden={shown !== 'spells'}>
            {(isStatic.value || !isComputer) && (
              <div class={styles.touchHelp}>
                <BuilderHelp />
              </div>
            )}
            <SpellFilterBar hasTable={isComputer} />
            {isComputer ? (
              <SpellMatrix slot={slot} />
            ) : (
              <SpellCards slot={slot} />
            )}
          </div>
        )}
        {shown === 'defenses' && (
          <Totals elements={ElementalStat.def} status={StatusStat.def} />
        )}
        {shown === 'attacks' && (
          <Totals elements={ElementalStat.atk} status={StatusStat.atk} />
        )}
      </Window>
      <ReleaseArea />
    </div>
  );
}

function Totals({
  elements,
  status,
}: {
  elements: ElementalStat;
  status: StatusStat;
}) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys scroll it when it has the focus.
    <div class={styles.tabTotals} data-scroll="y" tabIndex={0}>
      <EffectTotals stat={elements} />
      <hr />
      <EffectTotals stat={status} />
    </div>
  );
}

const TABS = ['spells', 'defenses', 'attacks'] as const;

/** The tabs (phone), the name of the slot (tablet) and the button to release the slot. */
function Toolbar() {
  const messages = useMessages();
  const { spells, ui } = messages;
  const slot = selectedSlot.value;
  const spell = slot && junctions.value[slot];
  if (layout.value === 'computer') return null;
  const isPhone = layout.value === 'phone';

  const releaseLabel = spell ? fill(ui.release, { spell: spells[spell] }) : '';
  return (
    <div class={styles.toolbar}>
      {isPhone ? (
        <div>
          {TABS.map((name) => (
            <TabButton key={name} name={name} />
          ))}
        </div>
      ) : (
        <h3>{slot ? slotName(messages, slot) : ui.all}</h3>
      )}
      {slot && spell && !held.value && (
        <button
          type="button"
          class={`button ${styles.release}`}
          aria-label={releaseLabel}
          onClick={() => releaseSlot(slot)}
        >
          {isPhone ? ui.releaseShort : releaseLabel}
        </button>
      )}
      {!spell && <ReleaseAllButton />}
      <PutBackButton />
    </div>
  );
}

function TabButton({ name }: { name: BuilderTab }) {
  const { ui } = useMessages();
  return (
    <button
      type="button"
      class={styles.tab}
      aria-pressed={visibleTab.value === name}
      onClick={() => {
        tab.value = name;
      }}
    >
      {ui[name]}
    </button>
  );
}

function ReleaseAllButton() {
  const { ui } = useMessages();
  if (held.value || !Object.values(junctions.value).some(Boolean)) return null;
  return (
    <button
      type="button"
      class={`button ${styles.release}`}
      onClick={releaseAll}
    >
      {ui.releaseAll}
    </button>
  );
}

function PutBackButton() {
  const { ui } = useMessages();
  if (!held.value || dragging.value) return null;
  return (
    <button type="button" class="button button-main" onClick={cancelMove}>
      {ui.putBack}
    </button>
  );
}

function ReleaseArea() {
  const { ui } = useMessages();
  const target = dropTarget.value;
  const isOverSlot = target !== null && target !== 'out';
  // On the phone, this area is above the totals that show the result.
  if (!heldFrom.value || (layout.value === 'phone' && isOverSlot)) return null;
  return (
    <div
      data-target="out"
      class={styles.releaseArea}
      data-over={target === 'out' || undefined}
    >
      {ui.dropToRelease}
    </div>
  );
}
