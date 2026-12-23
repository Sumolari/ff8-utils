import { batch, computed, signal } from '@preact/signals';
import {
  type Junctions,
  place,
  release,
  slotOfSpell,
  type Target,
} from '@/logic/junctions';
import {
  type BuilderTab,
  groupOfStat,
  type Slot,
  type StatGroup,
  slotsOfStat,
  statOfSlot,
  tabOfSlot,
} from '@/logic/slots';
import { ALL_SPELLS } from '@/logic/spells';
import type { SpellName } from '@/models/spell';
import { ALL_STATS, BaseStat, type Stat } from '@/models/stat';

export type Layout = 'computer' | 'tablet' | 'phone';
interface Hover {
  spell: SpellName;
  stat?: Stat;
  target?: Target;
}

export const DEFAULT_HIDDEN: readonly SpellName[] = ['apocalypse'];

// The static pages contain these first values: a change here changes the pages too.
export const layout = signal<Layout>('computer');
export const junctions = signal<Junctions>({});
export const hiddenSpells = signal<ReadonlySet<SpellName>>(
  new Set(DEFAULT_HIDDEN),
);

export const selectedSlot = signal<Slot | null>(null);
export const hover = signal<Hover | null>(null);
/** The spell that the user moves, and the slot that it comes from. */
export const held = signal<SpellName | null>(null);
export const heldFrom = signal<Slot | null>(null);
export const dragging = signal(false);
export const dropTarget = signal<Target | null>(null);
export const tab = signal<BuilderTab>('spells');
const dragTab = signal<BuilderTab | null>(null);

export const detailSpell = signal<SpellName | null>(null);
/** The spell that stays in the details when the pointer is on a different one. */
export const lockedSpell = signal<SpellName | null>(null);
export const detailOpen = signal(false);
export const filterOpen = signal(false);
export const menuOpen = signal(false);
/** The stat that sorts the spells from the best one. Without it, they are sorted by name. */
export const sortedStat = signal<Stat | null>(null);
/** The phone shows only this stat, and the tablet shows only its group. */
export const shownStat = signal<Stat>(BaseStat.hp);

export const isVisible = (spell: SpellName) => !hiddenSpells.value.has(spell);
export const visibleCount = computed(() => ALL_SPELLS.filter(isVisible).length);

/** The spell under the pointer or in movement, when it has no target slot yet. */
export const comparedSpell = computed(() => {
  if (held.value) return dropTarget.value ? null : held.value;
  return hover.value && !hover.value.target ? hover.value.spell : null;
});

export const activeSpell = computed(
  () => held.value ?? hover.value?.spell ?? null,
);

/** The junctions as they will be if the user completes the present action. */
export const nextJunctions = computed(() => {
  if (held.value)
    return dropTarget.value
      ? place(junctions.value, held.value, dropTarget.value, heldFrom.value)
      : junctions.value;
  return hover.value?.target
    ? place(junctions.value, hover.value.spell, hover.value.target)
    : junctions.value;
});

export const visibleTab = computed<BuilderTab>(() => {
  if (layout.value !== 'phone') return 'spells';
  return (dragging.value ? dragTab.value : null) ?? tab.value;
});

/** The slot that gets a spell when the user selects a value of this stat. */
export const slotForStat = (stat: Stat): Slot => {
  const selected = selectedSlot.value;
  if (selected && statOfSlot(selected) === stat) return selected;
  const slots = slotsOfStat(stat);
  return slots.find((slot) => !junctions.value[slot]) ?? slots[0];
};

export const cancelMove = () =>
  batch(() => {
    held.value = null;
    heldFrom.value = null;
    dropTarget.value = null;
    dragTab.value = null;
    dragging.value = false;
    hover.value = null;
  });

/** Ends all that belongs to one page, before a different page opens. */
export const closeTemporary = () =>
  batch(() => {
    cancelMove();
    detailOpen.value = false;
    filterOpen.value = false;
    menuOpen.value = false;
  });

export const junction = (spell: SpellName, target: Target) =>
  batch(() => {
    junctions.value = place(junctions.value, spell, target, heldFrom.value);
    if (target !== 'out') selectedSlot.value = target;
    cancelMove();
  });

/** A click on a value of the table completes the selected slot, but does not select a different one. */
export const junctionFromTable = (spell: SpellName, target: Target) =>
  batch(() => {
    const selected = selectedSlot.value;
    junction(spell, target);
    selectedSlot.value = selected === target ? null : selected;
  });

export const releaseSlot = (slot: Slot) =>
  batch(() => {
    junctions.value = release(junctions.value, slot);
    hover.value = null;
  });

export const selectSlot = (slot: Slot) =>
  batch(() => {
    if (held.value) {
      junction(held.value, slot);
      selectedSlot.value = slot;
      return;
    }
    selectedSlot.value = selectedSlot.value === slot ? null : slot;
    tab.value = 'spells';
    hover.value = null;
  });

export const toggleInSelectedSlot = (spell: SpellName) => {
  const slot = selectedSlot.value;
  if (!slot) return;
  heldFrom.value = null;
  junction(spell, slotOfSpell(junctions.value, spell) === slot ? 'out' : slot);
};

export const lift = (spell: SpellName, from: Slot | null) =>
  batch(() => {
    cancelMove();
    held.value = spell;
    heldFrom.value = from;
    dragging.value = true;
  });

export const moveOver = (target: Target | null) =>
  batch(() => {
    dropTarget.value = target;
    if (target && target !== 'out') dragTab.value = tabOfSlot(target);
  });

/** Without a selected slot, the next one that the user selects gets the spell. */
export const hold = (spell: SpellName) => {
  if (held.value === spell) return cancelMove();
  batch(() => {
    lift(spell, null);
    park();
  });
};

/** The spell stays held after a long press, and the next selected slot gets it. */
export const park = () =>
  batch(() => {
    dragging.value = false;
    dropTarget.value = null;
  });

export const drop = () => {
  const target = dropTarget.value;
  const canDrop = target && (target !== 'out' || heldFrom.value);
  if (held.value && canDrop) junction(held.value, target);
  else cancelMove();
};

export const sortBy = (stat: Stat) =>
  batch(() => {
    sortedStat.value = stat;
    shownStat.value = stat;
  });

export const toggleSort = (stat: Stat) => {
  if (sortedStat.value === stat) sortedStat.value = null;
  else sortBy(stat);
};

/** The columns of a different group hide the sorted one, so its sort stops. */
export const showGroup = (group: StatGroup) => {
  if (groupOfStat(shownStat.value) === group) return;
  batch(() => {
    sortedStat.value = null;
    shownStat.value =
      ALL_STATS.find((stat) => groupOfStat(stat) === group) ?? BaseStat.hp;
  });
};

export const setHidden = (spell: SpellName, hidden: boolean) => {
  const next = new Set(hiddenSpells.value);
  if (hidden) next.add(spell);
  else next.delete(spell);
  hiddenSpells.value = next;
};

export const showAllSpells = () => {
  hiddenSpells.value = new Set();
};

export const hideAllSpells = () => {
  hiddenSpells.value = new Set(ALL_SPELLS);
};

export const showDetail = (spell: SpellName) =>
  batch(() => {
    detailSpell.value = spell;
    detailOpen.value = layout.value === 'phone';
  });

export const previewDetail = (spell: SpellName) => {
  if (!lockedSpell.value) detailSpell.value = spell;
};

export const unlockDetail = () =>
  batch(() => {
    lockedSpell.value = null;
    // A finger does not point at a different spell, so the details close.
    if (layout.value !== 'computer') detailSpell.value = null;
  });

export const toggleLock = (spell: SpellName) => {
  if (lockedSpell.value === spell) return unlockDetail();
  batch(() => {
    showDetail(spell);
    lockedSpell.value = layout.value === 'phone' ? null : spell;
  });
};

export const resetStore = () =>
  batch(() => {
    cancelMove();
    junctions.value = {};
    hiddenSpells.value = new Set(DEFAULT_HIDDEN);
    selectedSlot.value = null;
    tab.value = 'spells';
    detailSpell.value = null;
    lockedSpell.value = null;
    detailOpen.value = false;
    filterOpen.value = false;
    menuOpen.value = false;
    layout.value = 'computer';
    sortedStat.value = null;
    shownStat.value = BaseStat.hp;
  });
