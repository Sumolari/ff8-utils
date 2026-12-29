import { batch } from '@preact/signals';
import type { Page } from '@/i18n/routes';
import { isPlayer } from '@/logic/card-players';
import { isCard } from '@/logic/cards';
import { isAbility } from '@/logic/guardian-forces';
import { isItem, isWeapon } from '@/logic/items';
import { isSameMention, type Mention } from '@/logic/mentions';
import { isShop, shopOfGroup, WEAPON_SHOPS } from '@/logic/shops';
import { isSpell } from '@/logic/spells';
import { parseEntry } from '@/logic/zones';
import type { Detail } from './detail';
import {
  abilityDetail,
  cardDetail,
  deckOpen,
  enemyDetail,
  enemyHash,
  enemyOfHash,
  gfDetail,
  gfHash,
  gfOfHash,
  itemDetail,
  mapDetail,
  mentions,
  playerDetail,
  pointDetail,
  shopDetail,
  sourceOpen,
  spellDetail,
  storyPoint,
  viewerOpen,
  zoneDetail,
} from './store';

const NUMBERED = /^(item|shop|weapon|card|player|ability)-(\d+)$/;

/** The entry of a list that the address of a link names, for example "#card-10" on the cards list. */
export const mentionOf = (page: Page, hash: string): Mention | undefined => {
  const name = hash.slice(1);
  if (page === 'spellList')
    return isSpell(name) ? { kind: 'spell', id: name } : undefined;
  if (page === 'gfList') {
    const id = gfOfHash(name);
    return id && { kind: 'gf', id };
  }
  if (page === 'enemyList') {
    const id = enemyOfHash(name);
    return id && { kind: 'enemy', id };
  }
  if (page === 'zoneList' || page === 'pointList') {
    const entry = parseEntry(name);
    return entry && page === `${entry.kind}List` ? entry : undefined;
  }
  const [, kind, digits] = NUMBERED.exec(name) ?? [];
  const id = Number(digits);
  if (page === 'itemList' && kind === 'item' && isItem(id)) return { kind, id };
  if (page === 'cardList' && kind === 'card' && isCard(id)) return { kind, id };
  if (page === 'playerList' && kind === 'player' && isPlayer(id))
    return { kind, id };
  if (page === 'abilityList' && kind === 'ability' && isAbility(id))
    return { kind, id };
  if (page === 'shopList' && kind === 'shop' && isShop(id)) return { kind, id };
  if (page === 'shopList' && kind === 'weapon' && isWeapon(id))
    return {
      kind: 'shop',
      id: shopOfGroup(WEAPON_SHOPS, storyPoint.value).number,
      weapon: id,
    };
  return undefined;
};

/** The part of an address that names an entry: `mentionOf` finds the entry again. */
export const hashOf = (mention: Mention): string => {
  const { kind, id } = mention;
  if (kind === 'spell') return id;
  if (kind === 'enemy') return enemyHash(id);
  if (kind === 'gf') return gfHash(id);
  if (kind === 'shop' && mention.weapon !== undefined)
    return `weapon-${mention.weapon}`;
  return `${kind}-${id}`;
};

/** The details of a list. On the phone, they are a dialog below the one of the mentions. */
const SHEETS = {
  spell: spellDetail,
  enemy: enemyDetail,
  gf: gfDetail,
  ability: abilityDetail,
  item: itemDetail,
  shop: shopDetail,
  card: cardDetail,
  player: playerDetail,
  zone: zoneDetail,
  point: pointDetail,
} as Record<Mention['kind'], Detail<string | number>>;

const openSheet = () =>
  [mapDetail, ...Object.values(SHEETS)].find(({ open }) => open.value);
/** The dialogs with links, which can be above or below the one of the mentions. */
const OTHERS = [deckOpen, viewerOpen, sourceOpen];
const isAboveSheet = () => !OTHERS.some((open) => open.value);

/** The entry that the phone shows immediately below the mentions. */
export const sheetMention = (): Mention | undefined => {
  if (!isAboveSheet()) return undefined;
  if (mapDetail.open.value) {
    const [kind, id] = (mapDetail.shown.value ?? '').split('-');
    if (kind === 'zone' || kind === 'point') return { kind, id: Number(id) };
  }
  for (const [kind, { open, shown }] of Object.entries(SHEETS))
    if (open.value && shown.value !== null)
      return { kind, id: shown.value } as Mention;
  return undefined;
};

/** A mention replaces the content of the dialog. If it comes from a dialog above it, that one closes. */
export const openMention = (mention: Mention, isInside: boolean) => {
  const before = mentions.value;
  const last = before.at(-1);
  batch(() => {
    if (last && !isInside) for (const open of OTHERS) open.value = false;
    // A link can also change only the picture of the same zone.
    const isSame = last && isSameMention(last, mention);
    mentions.value = [...(isSame ? before.slice(0, -1) : before), mention];
  });
};

export const goBackInMentions = () => {
  mentions.value = mentions.value.slice(0, -1);
};

/** Closing the dialog of the mentions on the phone also closes the details below it. */
export const mentionOpen = {
  get value() {
    return mentions.value.length > 0;
  },
  set value(isOpen) {
    if (isOpen || !this.value) return;
    batch(() => {
      const sheet = isAboveSheet() && openSheet();
      if (sheet) sheet.open.value = false;
      mentions.value = [];
    });
  },
};
