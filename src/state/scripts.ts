import { signal } from '@preact/signals';
import { ofEdition } from '@/logic/edition';
import type { EnemyName } from '@/logic/enemies';
import type { Behavior } from '@/models/script';

type Scripts = Record<EnemyName, Behavior>;

/** The scripts of all the enemies are a large file, so the browser gets them only when necessary. */
export const scripts = signal<Scripts | 'loading' | 'failed' | null>(null);

export async function loadScripts() {
  if (scripts.value !== null && scripts.value !== 'failed') return;
  scripts.value = 'loading';
  try {
    const file = await import('@/data/enemy-scripts.json');
    scripts.value = ofEdition(
      'enemy-scripts',
      file.default,
    ) as unknown as Scripts;
  } catch {
    scripts.value = 'failed';
  }
}
