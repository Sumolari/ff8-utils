import { afterEach, describe, expect, it, vi } from 'vitest';
import { ElementalStat } from '@/models/stat';
import { connectBrowser, STORAGE_KEY } from './browser';
import {
  comparedSpell,
  drop,
  held,
  hiddenSpells,
  hideAllSpells,
  hover,
  junction,
  junctionFromTable,
  junctions,
  layout,
  lift,
  moveOver,
  nextJunctions,
  park,
  selectedSlot,
  selectSlot,
  showAllSpells,
  showGroup,
  shownStat,
  slotForStat,
  sortedStat,
  toggleInSelectedSlot,
  toggleSort,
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
  toggleSort(ElementalStat.def);
  expect(sortedStat.value).toBe('elemDef');
  expect(shownStat.value).toBe('elemDef');
  toggleSort(ElementalStat.def);
  expect(sortedStat.value).toBeNull();
  expect(shownStat.value).toBe('elemDef');
});

it('a different group of stats stops the sort', () => {
  toggleSort(ElementalStat.def);
  showGroup('elements');
  expect(sortedStat.value).toBe('elemDef');
  showGroup('status');
  expect(sortedStat.value).toBeNull();
  expect(shownStat.value).toBe('stAtk');
});

it('the filter shows all or none', () => {
  expect(visibleCount.value).toBe(49);
  showAllSpells();
  expect(visibleCount.value).toBe(50);
  hideAllSpells();
  expect(visibleCount.value).toBe(0);
});

describe('connectBrowser', () => {
  let disconnect = () => {};
  const connect = () => {
    disconnect = connectBrowser();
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

  it.each(['{', '7', '{"junctions":3}'])('ignores bad data: %s', (data) => {
    localStorage.setItem(STORAGE_KEY, data);
    connect();
    expect(junctions.value).toEqual({});
    expect([...hiddenSpells.value]).toEqual(['apocalypse']);
  });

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
    connect();
    expect(sortedStat.value).toBe('elemDef');
  });
});
