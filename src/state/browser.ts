import { batch, effect } from '@preact/signals';
import { parseJunctions } from '@/logic/junctions';
import { isSpell } from '@/logic/spells';
import { ALL_STATS, type Stat } from '@/models/stat';
import {
  held,
  hiddenSpells,
  junctions,
  type Layout,
  layout,
  sortBy,
} from './store';

export const STORAGE_KEY = 'ff8-utils.state';

// The CSS files use the same limits.
const COMPUTER = '(width >= 1240px) and (pointer: fine)';
const PHONE = '(width < 700px)';

const restore = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!saved) return;
    junctions.value = parseJunctions(saved.junctions);
    if (Array.isArray(saved.hidden))
      hiddenSpells.value = new Set(saved.hidden.filter(isSpell));
  } catch {
    // The storage is not available or its data is not JSON: the first values stay.
  }
};

const save = () => {
  const state = JSON.stringify({
    junctions: junctions.value,
    hidden: [...hiddenSpells.value],
  });
  try {
    localStorage.setItem(STORAGE_KEY, state);
  } catch {
    // The storage is full or not available: the page works without it.
  }
};

const watchLayout = () => {
  const computer = matchMedia(COMPUTER);
  const phone = matchMedia(PHONE);
  const update = () => {
    const next: Layout = phone.matches
      ? 'phone'
      : computer.matches
        ? 'computer'
        : 'tablet';
    layout.value = next;
  };
  update();
  computer.addEventListener('change', update);
  phone.addEventListener('change', update);
  return () => {
    computer.removeEventListener('change', update);
    phone.removeEventListener('change', update);
  };
};

/** A link can name a spell to junction (builder) or a stat to show (all junctions). */
export const readHash = (hash: string) => {
  const name = hash.slice(1);
  if (!name) return;
  if (isSpell(name)) held.value = name;
  else if (ALL_STATS.includes(name as Stat)) sortBy(name as Stat);
  history.replaceState(history.state, '', location.pathname);
};

/** Connects the state to the browser, after the page has its first values. */
export const connectBrowser = () => {
  const stopLayout = batch(() => {
    restore();
    readHash(location.hash);
    return watchLayout();
  });
  const stopSave = effect(save);
  return () => {
    stopLayout();
    stopSave();
  };
};
