import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { connectBrowser, readHash } from './browser';
import {
  goBackInMentions,
  hashOf,
  mentionOf,
  mentionOpen,
  openMention,
  sheetMention,
} from './mentions';
import { restoreSelection } from './selection';
import {
  cardDetail,
  deckOpen,
  layout,
  mentions,
  openDeck,
  playerDetail,
  resetStore,
  showSpoilers,
  storyPoint,
} from './store';

const CARD = { kind: 'card', id: 104 } as const;
const PLAYER = { kind: 'player', id: 10 } as const;

describe('the entry of a link', () => {
  it('needs the page of its list', () => {
    expect(mentionOf('spellList', '#ultima')).toEqual({
      kind: 'spell',
      id: 'ultima',
    });
    expect(mentionOf('builder', '#ultima')).toBeUndefined();
    expect(mentionOf('spellList', '#hp')).toBeUndefined();
    expect(mentionOf('cardList', '#card-104')).toEqual(CARD);
    expect(mentionOf('solver', '#player-10')).toBeUndefined();
    expect(mentionOf('cardList', '#card-999')).toBeUndefined();
    expect(mentionOf('cardList', '')).toBeUndefined();
  });

  it('can have a part of a zone or a weapon', () => {
    const zone = mentionOf('zoneList', '#zone-93-part-2');
    expect(zone).toMatchObject({ kind: 'zone', id: 93 });
    expect(zone).toHaveProperty('scene', expect.any(String));
    expect(mentionOf('pointList', '#zone-93')).toBeUndefined();
    expect(mentionOf('map', '#zone-93')).toBeUndefined();
    expect(mentionOf('shopList', '#weapon-3')).toMatchObject({
      kind: 'shop',
      weapon: 3,
    });
  });

  it('finds a hidden enemy without its name', () => {
    showSpoilers.value = false;
    storyPoint.value = 0;
    expect(mentionOf('enemyList', '#hidden-1')?.kind).toBe('enemy');
    resetStore();
  });
});

describe('the address of an entry', () => {
  afterEach(resetStore);

  it('does not have a hidden name, and is the same for all the users', () => {
    const gf = { kind: 'gf', id: 'eden' } as const;
    const enemy = { kind: 'enemy', id: 'tonberry-king' } as const;
    expect(hashOf(gf)).toBe('eden');
    showSpoilers.value = false;
    storyPoint.value = 65;
    const [gfHash, enemyHash] = [hashOf(gf), hashOf(enemy)];
    expect(gfHash).toMatch(/^hidden-\d+$/);
    expect(enemyHash).toMatch(/^hidden-\d+$/);
    showSpoilers.value = true;
    expect(mentionOf('gfList', `#${gfHash}`)).toEqual(gf);
    expect(mentionOf('enemyList', `#${enemyHash}`)).toEqual(enemy);
  });
});

describe('the dialog of the mentions', () => {
  let disconnect = () => {};
  beforeEach(() => {
    history.replaceState(null, '');
    disconnect = connectBrowser('cardList');
  });
  afterEach(() => {
    disconnect();
    resetStore();
  });

  it('adds each entry to the history of the browser', () => {
    const before = history.length;
    openMention(PLAYER, false);
    openMention(CARD, true);
    openMention(CARD, true);
    expect(history.length).toBe(before + 2);
    expect(history.state.mentions).toEqual([PLAYER, CARD]);
    goBackInMentions();
    expect(mentions.value).toEqual([PLAYER]);
    history.replaceState({ selected: null, mentions: [CARD] }, '');
    restoreSelection('cardList');
    expect(mentions.value).toEqual([CARD]);
    mentionOpen.value = false;
    expect(history.state.mentions).toEqual([]);
  });

  it('closes when a link opens a list', () => {
    openMention(PLAYER, false);
    readHash('#card-104', 'cardList');
    expect(mentions.value).toEqual([]);
    expect(cardDetail.locked.value).toBe(104);
  });

  it('closes the details of the phone, but not when it goes back to them', () => {
    layout.value = 'phone';
    cardDetail.lock(104);
    openMention(PLAYER, false);
    expect(sheetMention()).toEqual(CARD);
    goBackInMentions();
    expect(cardDetail.open.value).toBe(true);
    openMention(PLAYER, false);
    mentionOpen.value = false;
    expect(cardDetail.open.value).toBe(false);
  });

  it('closes a dialog above it, and stays above one that was already open', () => {
    playerDetail.lock(10);
    openDeck(10);
    openMention(CARD, false);
    mentionOpen.value = false;
    expect(deckOpen.value).toBe(true);
    openMention(CARD, false);
    openMention(PLAYER, true);
    expect(deckOpen.value).toBe(true);
    openMention(CARD, false);
    expect(deckOpen.value).toBe(false);
    expect(mentions.value).toHaveLength(3);
  });
});
