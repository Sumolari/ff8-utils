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
    expect(history.state).toEqual({ selected: 'aura' });
    spellDetail.toggleLock('aura');
    expect(history.state).toEqual({ selected: null });
    expect(location.hash).toBe('');
  });

  it('shows the selection of an entry without a new one', () => {
    spellDetail.lock('ultima');
    const push = vi.spyOn(history, 'pushState');
    history.replaceState({ selected: 'cure' }, '');
    restoreSelection('spellList');
    expect(spellDetail.locked.value).toBe('cure');
    history.replaceState({ selected: null }, '');
    restoreSelection('spellList');
    expect(spellDetail.locked.value).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it('also has the details that the phone opens and closes', () => {
    layout.value = 'phone';
    spellDetail.lock('ultima');
    expect(history.state).toEqual({ selected: 'ultima' });
    spellDetail.open.value = false;
    expect(history.state).toEqual({ selected: null });
    history.replaceState({ selected: 'ultima' }, '');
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
