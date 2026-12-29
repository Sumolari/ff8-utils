import '@testing-library/jest-dom/vitest';
import { act, cleanup } from '@testing-library/preact';
import { afterEach, beforeEach, vi } from 'vitest';
import { simulator } from '@/state/arena';
import { resetSolver } from '@/state/solver';
import { resetStore } from '@/state/store';
import { resetTeam } from '@/state/team';

// jsdom has no media queries, no layout, no modal dialogs and no scroll.
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  Element.prototype.scrollIntoView = () => {};
});

afterEach(async () => {
  // Without `act`, Preact ends the effects later, when the last test can already be without a document.
  await act(cleanup);
  resetStore();
  simulator.restart();
  resetSolver();
  resetTeam();
  localStorage.clear();
  sessionStorage.clear();
  history.replaceState(null, '', location.pathname);
  vi.unstubAllGlobals();
});
