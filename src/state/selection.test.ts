import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectBrowser } from './browser';
import { recordPage, restoreSelection } from './selection';
import { closeTemporary, layout, spellDetail } from './store';

let disconnect = () => {};

describe('the selection in the history of the browser', () => {
  beforeEach(() => {
    disconnect = connectBrowser('spellList');
  });
  afterEach(() => disconnect());

  it('adds an entry for each selection, not for a preview', () => {
    const before = history.length;
    spellDetail.preview('cure');
    expect(history.length).toBe(before);
    spellDetail.toggleLock('ultima');
    spellDetail.toggleLock('aura');
    expect(history.length).toBe(before + 2);
    expect(history.state).toEqual({ selected: 'aura', mentions: [] });
    spellDetail.toggleLock('aura');
    expect(history.state).toEqual({ selected: null, mentions: [] });
    expect(location.hash).toBe('');
    spellDetail.toggleLock('ultima');
    expect(location.hash).toBe('#ultima');
  });

  it('shows the selection of an entry without a new one', () => {
    spellDetail.lock('ultima');
    const push = vi.spyOn(history, 'pushState');
    history.replaceState({ selected: 'cure', mentions: [] }, '');
    restoreSelection('spellList');
    expect(spellDetail.locked.value).toBe('cure');
    history.replaceState({ selected: null, mentions: [] }, '');
    restoreSelection('spellList');
    expect(spellDetail.locked.value).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it('also has the details that the phone opens and closes', () => {
    layout.value = 'phone';
    spellDetail.lock('ultima');
    expect(history.state).toEqual({ selected: 'ultima', mentions: [] });
    spellDetail.open.value = false;
    expect(history.state).toEqual({ selected: null, mentions: [] });
    history.replaceState({ selected: 'ultima', mentions: [] }, '');
    restoreSelection('spellList');
    expect(spellDetail.open.value).toBe(true);
    closeTemporary();
  });

  it('ignores a page without details', () => {
    recordPage('about');
    const before = history.length;
    spellDetail.lock('ultima');
    expect(history.length).toBe(before);
  });
});
