import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Page } from '@/i18n/routes';
import { ElementalStat } from '@/models/stat';
import { connectBrowser, REVEALED_KEY, STORAGE_KEY } from './browser';
import {
  comparedSpell,
  drop,
  enemyDetail,
  enemyHash,
  held,
  hiddenSpells,
  hideAllSpells,
  hover,
  isEventHidden,
  junction,
  junctionFromTable,
  junctions,
  layout,
  lift,
  moveOver,
  nextJunctions,
  park,
  partyLevels,
  revealEvent,
  selectedSlot,
  selectSlot,
  selectStory,
  setLevel,
  showAllSpells,
  showGroup,
  showSpoilers,
  situation,
  slotForStat,
  spellDetail,
  spellSort,
  toggleInSelectedSlot,
  visibleCount,
  visibleTab,
} from './store';

describe('selection', () => {
  it('selects a slot and then clears it', () => {
    selectSlot('hp');
    expect(selectedSlot.value).toBe('hp');
    selectSlot('hp');
    expect(selectedSlot.value).toBeNull();
  });

  it('junctions and releases a spell in the selected slot', () => {
    selectSlot('hp');
    toggleInSelectedSlot('ultima');
    expect(junctions.value).toEqual({ hp: 'ultima' });
    toggleInSelectedSlot('ultima');
    expect(junctions.value).toEqual({});
    expect(selectedSlot.value).toBe('hp');
  });

  it('stays the same or ends after a click in the table', () => {
    junctionFromTable('ultima', 'hp');
    expect(selectedSlot.value).toBeNull();
    selectedSlot.value = 'str';
    junctionFromTable('full', 'hp');
    expect(selectedSlot.value).toBe('str');
    junctionFromTable('ultima', 'str');
    expect(selectedSlot.value).toBeNull();
    selectedSlot.value = 'str';
    junctionFromTable('ultima', 'out');
    expect(selectedSlot.value).toBe('str');
    expect(junctions.value).toEqual({ hp: 'full' });
  });

  it('uses the first empty slot of a stat', () => {
    junction('shell', 'elemDef1');
    selectedSlot.value = null;
    expect(slotForStat(ElementalStat.def)).toBe('elemDef2');
    selectedSlot.value = 'elemDef4';
    expect(slotForStat(ElementalStat.def)).toBe('elemDef4');
  });
});

describe('movement', () => {
  it('shows the result before the drop', () => {
    lift('ultima', null);
    expect(comparedSpell.value).toBe('ultima');
    moveOver('hp');
    expect(comparedSpell.value).toBeNull();
    expect(nextJunctions.value).toEqual({ hp: 'ultima' });
    expect(junctions.value).toEqual({});
    drop();
    expect(junctions.value).toEqual({ hp: 'ultima' });
    expect(held.value).toBeNull();
  });

  it('changes nothing when the drop is outside', () => {
    junction('ultima', 'hp');
    lift('ultima', 'hp');
    moveOver(null);
    drop();
    expect(junctions.value).toEqual({ hp: 'ultima' });
  });

  it('releases a spell that comes from a slot', () => {
    junction('ultima', 'hp');
    lift('ultima', 'hp');
    moveOver('out');
    drop();
    expect(junctions.value).toEqual({});
  });

  it('keeps the spell after a long press, for the next slot', () => {
    lift('ultima', null);
    park();
    expect(held.value).toBe('ultima');
    selectSlot('str');
    expect(junctions.value).toEqual({ str: 'ultima' });
    expect(held.value).toBeNull();
  });

  it('opens the tab of the slot on the phone, only during the drag', () => {
    layout.value = 'phone';
    lift('firaga', null);
    moveOver('elemAtk');
    expect(visibleTab.value).toBe('attacks');
    moveOver('elemDef1');
    expect(visibleTab.value).toBe('defenses');
    moveOver(null);
    expect(visibleTab.value).toBe('defenses');
    drop();
    expect(visibleTab.value).toBe('spells');
  });

  it('shows the result of the value under the pointer', () => {
    hover.value = { spell: 'ultima', target: 'hp' };
    expect(nextJunctions.value).toEqual({ hp: 'ultima' });
    hover.value = { spell: 'ultima' };
    expect(comparedSpell.value).toBe('ultima');
  });
});

it('toggleSort starts and stops the sort by a stat', () => {
  spellSort.toggle(ElementalStat.def);
  expect(spellSort.sorted.value).toBe('elemDef');
  expect(spellSort.shown.value).toBe('elemDef');
  spellSort.toggle(ElementalStat.def);
  expect(spellSort.sorted.value).toBeNull();
  expect(spellSort.shown.value).toBe('elemDef');
});

it('a different group of stats stops the sort', () => {
  spellSort.toggle(ElementalStat.def);
  showGroup('elements');
  expect(spellSort.sorted.value).toBe('elemDef');
  showGroup('status');
  expect(spellSort.sorted.value).toBeNull();
  expect(spellSort.shown.value).toBe('stAtk');
});

it('the filter shows all or none', () => {
  expect(visibleCount.value).toBe(49);
  showAllSpells();
  expect(visibleCount.value).toBe(50);
  hideAllSpells();
  expect(visibleCount.value).toBe(0);
});

it('the pointer does not change the details that a dialog shows', () => {
  layout.value = 'phone';
  spellDetail.lock('ultima');
  spellDetail.preview('aero');
  expect(spellDetail.shown.value).toBe('ultima');
  spellDetail.open.value = false;
  spellDetail.preview('aero');
  expect(spellDetail.shown.value).toBe('aero');
});

describe('connectBrowser', () => {
  let disconnect = () => {};
  const connect = (page: Page = 'builder') => {
    disconnect = connectBrowser(page);
  };
  afterEach(() => {
    disconnect();
    disconnect = () => {};
    location.hash = '';
  });
  const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');

  it('restores and saves the junctions and the filter', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ junctions: { hp: 'full' }, hidden: ['ultima', 'x'] }),
    );
    connect();
    expect(junctions.value).toEqual({ hp: 'full' });
    expect([...hiddenSpells.value]).toEqual(['ultima']);
    junction('aura', 'str');
    expect(saved().junctions).toEqual({ hp: 'full', str: 'aura' });
  });

  it('restores and saves the settings of the game', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        spoilers: false,
        story: 65,
        party: 100,
        levels: { squall: 12, zell: 101, x: 3 },
        fighters: ['squall', 'x'],
      }),
    );
    connect();
    expect(situation.value).toEqual({ story: 65, average: 12 });
    expect(partyLevels.value).toEqual({ squall: 12 });
    setLevel('zell', 21);
    expect(situation.value.average).toBe(16);
    selectStory(117);
    expect(isEventHidden(65)).toBe(false);
    expect(isEventHidden(92)).toBe(false);
    expect(isEventHidden(117)).toBe(true);
    expect(isEventHidden(122)).toBe(true);
    expect(saved()).toMatchObject({
      spoilers: false,
      story: 117,
      party: null,
      levels: { squall: 12, zell: 21 },
      fighters: ['squall', 'zell'],
    });
  });

  it('keeps the revealed names only in the session', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ spoilers: false, story: 65, revealed: [92] }),
    );
    sessionStorage.setItem(
      REVEALED_KEY,
      '{"events":[117,118],"enemies":["bomb","x"]}',
    );
    connect();
    expect(isEventHidden(92)).toBe(true);
    expect(isEventHidden(117)).toBe(false);
    revealEvent(92);
    expect(saved()).not.toHaveProperty('revealed');
    expect(sessionStorage.getItem(REVEALED_KEY)).toBe(
      '{"events":[117,92],"enemies":["bomb"],"zones":[],"names":[]}',
    );
  });

  it.each(['{', '7', '{"junctions":3,"story":25,"levels":7,"fighters":1}'])(
    'ignores bad data: %s',
    (data) => {
      localStorage.setItem(STORAGE_KEY, data);
      connect();
      expect(junctions.value).toEqual({});
      expect([...hiddenSpells.value]).toEqual(['apocalypse']);
      expect(situation.value).toEqual({ story: 4050, average: null });
      expect(showSpoilers.value).toBe(true);
    },
  );

  it('works without storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(connect).not.toThrow();
  });

  it('reads the spell or the stat of the link', () => {
    location.hash = '#ultima';
    connect();
    expect(held.value).toBe('ultima');
    expect(location.hash).toBe('');
    disconnect();
    location.hash = '#elemDef';
    connect('spellList');
    expect(spellSort.sorted.value).toBe('elemDef');
    disconnect();
    location.hash = '#ultima';
    connect('spellList');
    expect(spellDetail.locked.value).toBe('ultima');
    disconnect();
    location.hash = '#ifrit';
    connect('enemyList');
    expect(enemyDetail.locked.value).toBe('ifrit');
  });

  it('has links to hidden enemies that do not show the name', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ spoilers: false, story: 92 }),
    );
    connect('enemyList');
    const hash = enemyHash('tonberry-king');
    expect(hash).toMatch(/^hidden-\d+$/);
    expect(enemyHash('bite-bug')).toBe('bite-bug');
    disconnect();
    location.hash = `#${hash}`;
    connect('enemyList');
    expect(enemyDetail.locked.value).toBe('tonberry-king');
    disconnect();
    enemyDetail.reset();
    location.hash = '#hidden-999';
    connect('enemyList');
    expect(enemyDetail.locked.value).toBeNull();
  });
});
