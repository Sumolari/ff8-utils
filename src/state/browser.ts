import { batch, effect } from '@preact/signals';
import type { Page } from '@/i18n/routes';
import { parseJunctions } from '@/logic/junctions';
import { isLevel } from '@/logic/levels';
import { isSpell } from '@/logic/spells';
import { ALL_CHARACTERS, isEvent, isStoryPoint } from '@/logic/story';
import { ALL_STATS, type Stat } from '@/models/stat';
import {
  enemyDetail,
  enemyOfHash,
  fighters,
  held,
  hiddenSpells,
  junctions,
  type Layout,
  layout,
  partyEvent,
  partyLevels,
  revealedEvents,
  showSpoilers,
  spellDetail,
  spellSort,
  storyPoint,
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
    showSpoilers.value = saved.spoilers !== false;
    if (isStoryPoint(saved.story)) storyPoint.value = saved.story;
    if (isEvent(saved.party)) partyEvent.value = saved.party;
    if (Array.isArray(saved.revealed))
      revealedEvents.value = new Set(saved.revealed.filter(isEvent));
    const levels = Object(saved.levels);
    partyLevels.value = Object.fromEntries(
      ALL_CHARACTERS.filter((name) => isLevel(levels[name])).map((name) => [
        name,
        levels[name],
      ]),
    );
    if (Array.isArray(saved.fighters))
      fighters.value = ALL_CHARACTERS.filter((name) =>
        saved.fighters.includes(name),
      );
  } catch {
    // The storage is not available or its data is not JSON: the first values stay.
  }
};

const save = () => {
  const state = JSON.stringify({
    junctions: junctions.value,
    hidden: [...hiddenSpells.value],
    spoilers: showSpoilers.value,
    story: storyPoint.value,
    party: partyEvent.value,
    revealed: [...revealedEvents.value],
    levels: partyLevels.value,
    fighters: fighters.value,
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

/**
 * A link can name a spell to junction (builder), a spell to show or a stat to sort by (spells list),
 * or an enemy to show (enemies list).
 */
export const readHash = (hash: string, page: Page) => {
  const name = hash.slice(1);
  if (!name) return;
  if (page === 'builder' && isSpell(name)) held.value = name;
  if (page === 'spellList') {
    if (isSpell(name)) spellDetail.lock(name);
    else if (ALL_STATS.includes(name as Stat)) spellSort.by(name as Stat);
  }
  if (page === 'enemyList') {
    const enemy = enemyOfHash(name);
    if (enemy) enemyDetail.lock(enemy);
  }
  history.replaceState(history.state, '', location.pathname);
};

/** Connects the state to the browser, after the page has its first values. */
export const connectBrowser = (page: Page) => {
  const stopLayout = batch(() => {
    restore();
    const stop = watchLayout();
    // The layout decides how the details open.
    readHash(location.hash, page);
    return stop;
  });
  const stopSave = effect(save);
  return () => {
    stopLayout();
    stopSave();
  };
};
