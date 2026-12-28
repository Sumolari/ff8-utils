import { signal } from '@preact/signals';
import type { ComponentType } from 'preact';

const loaded = signal<{ Dialogs: ComponentType } | null>(null);

export const loadDialogs = async () => {
  loaded.value ??= await import('./dialogs');
};

/** The page starts without the dialogs. A dialog that is already open appears when its code arrives. */
export function LateDialogs() {
  const Dialogs = loaded.value?.Dialogs;
  return Dialogs ? <Dialogs /> : null;
}
