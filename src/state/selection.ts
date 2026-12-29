import { computed, effect, signal } from '@preact/signals';
import type { Page } from '@/i18n/routes';
import type { Detail } from './detail';
import {
  abilityDetail,
  cardDetail,
  enemyDetail,
  gfDetail,
  itemDetail,
  mapDetail,
  playerDetail,
  pointDetail,
  shopDetail,
  spellDetail,
  zoneDetail,
} from './store';

type Name = string | number;

const detailOf = <Entry extends Name>(detail: Detail<Entry>) => ({
  selected: computed(() => detail.selected.value as Name | null),
  select: (name: Name | null) => detail.select(name as Entry | null),
});

const DETAILS: Partial<Record<Page, ReturnType<typeof detailOf>>> = {
  best: detailOf(spellDetail),
  spellList: detailOf(spellDetail),
  enemyList: detailOf(enemyDetail),
  gfList: detailOf(gfDetail),
  abilityList: detailOf(abilityDetail),
  itemList: detailOf(itemDetail),
  shopList: detailOf(shopDetail),
  shopMatrix: detailOf(shopDetail),
  cardList: detailOf(cardDetail),
  playerList: detailOf(playerDetail),
  map: detailOf(mapDetail),
  zoneList: detailOf(zoneDetail),
  pointList: detailOf(pointDetail),
};

const shownPage = signal<Page | null>(null);

/** The selection of a history entry, or nothing if the entry is new. */
const recorded = (): { selected: Name | null } | null =>
  history.state && 'selected' in history.state ? history.state : null;

/** Shows the selection that the page had in this history entry. */
export const restoreSelection = (page: Page) => {
  const entry = recorded();
  if (entry) DETAILS[page]?.select(entry.selected);
};

/** Call it in the same batch as the changes that a new page makes to the selection. */
export const recordPage = (page: Page) => {
  shownPage.value = page;
};

/**
 * Each selection of an entry adds one to the history of the browser. The address stays the same, because the name
 * of an entry can be a spoiler.
 */
export const connectHistory = (page: Page) => {
  recordPage(page);
  return effect(() => {
    if (!shownPage.value) return;
    const selected = DETAILS[shownPage.value]?.selected.value ?? null;
    const entry = recorded();
    if (!entry) history.replaceState({ selected }, '');
    else if (entry.selected !== selected) history.pushState({ selected }, '');
  });
};
