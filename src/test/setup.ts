import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/preact';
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

afterEach(() => {
  cleanup();
  resetStore();
  simulator.restart();
  resetSolver();
  resetTeam();
  localStorage.clear();
  history.replaceState(null, '');
  vi.unstubAllGlobals();
});
