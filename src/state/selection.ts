import { computed, effect, signal } from '@preact/signals';
import type { Page } from '@/i18n/routes';
import type { Mention } from '@/logic/mentions';
import type { Detail } from './detail';
import { hashOf } from './mentions';
import { isPlaceInPage } from './place-in-page';
import {
  abilityDetail,
  cardDetail,
  enemyDetail,
  gfDetail,
  itemDetail,
  mapDetail,
  mentions,
  playerDetail,
  pointDetail,
  shopDetail,
  spellDetail,
  zoneDetail,
} from './store';

type Name = string | number;

const detailOf = <Entry extends Name>(
  detail: Detail<Entry>,
  toHash: (name: Entry) => string,
) => ({
  selected: computed(() => detail.selected.value as Name | null),
  select: (name: Name | null) => detail.select(name as Entry | null),
  hash: computed(() => {
    const name = detail.selected.value;
    return name === null ? '' : `#${toHash(name)}`;
  }),
});

const SPELL = detailOf(spellDetail, (id) => hashOf({ kind: 'spell', id }));
const SHOP = detailOf(shopDetail, (id) => hashOf({ kind: 'shop', id }));
const DETAILS: Partial<Record<Page, ReturnType<typeof detailOf>>> = {
  best: SPELL,
  spellList: SPELL,
  enemyList: detailOf(enemyDetail, (id) => hashOf({ kind: 'enemy', id })),
  gfList: detailOf(gfDetail, (id) => hashOf({ kind: 'gf', id })),
  abilityList: detailOf(abilityDetail, (id) => hashOf({ kind: 'ability', id })),
  itemList: detailOf(itemDetail, (id) => hashOf({ kind: 'item', id })),
  shopList: SHOP,
  shopMatrix: SHOP,
  cardList: detailOf(cardDetail, (id) => hashOf({ kind: 'card', id })),
  playerList: detailOf(playerDetail, (id) => hashOf({ kind: 'player', id })),
  map: detailOf(mapDetail, (name) => name),
  zoneList: detailOf(zoneDetail, (id) => hashOf({ kind: 'zone', id })),
  pointList: detailOf(pointDetail, (id) => hashOf({ kind: 'point', id })),
};

/** The object is new after each change of page or of language, so the history always gets it. */
const shown = signal<{ page: Page } | null>(null);
export const shownPage = computed(() => shown.value?.page);

interface Entry {
  selected: Name | null;
  /** The dialog above the selection. */
  mentions: readonly Mention[];
}

const areEqual = (a: Entry, b: Entry) =>
  JSON.stringify([a.selected, a.mentions]) ===
  JSON.stringify([b.selected, b.mentions]);

/** What the page shows in a history entry, or nothing if the entry is new. */
export const recorded = (): Entry | null =>
  history.state && 'mentions' in history.state ? history.state : null;

/** Shows the selection and the dialog that the page had in this history entry. */
export const restoreSelection = (page: Page) => {
  const entry = recorded();
  if (!entry) return;
  DETAILS[page]?.select(entry.selected);
  mentions.value = entry.mentions;
};

/** Call it in the same batch as the changes that a new page makes to the selection. */
export const recordPage = (page: Page) => {
  shown.value = { page };
};

/**
 * Each selection of an entry and each mention adds one to the history of the browser. The address has the selection,
 * so that the user can share it.
 */
export const connectHistory = (page: Page) => {
  recordPage(page);
  return effect(() => {
    if (!shown.value) return;
    const detail = DETAILS[shown.value.page];
    const next: Entry = {
      selected: detail?.selected.value ?? null,
      mentions: mentions.value,
    };
    const place = isPlaceInPage(location.hash) ? location.hash : '';
    const hash = detail ? detail.hash.value : place;
    const address = `${location.pathname}${location.search}${hash}`;
    const entry = recorded();
    if (entry && !areEqual(entry, next)) history.pushState(next, '', address);
    else if (!entry || location.hash !== hash)
      history.replaceState(next, '', address);
  });
};
