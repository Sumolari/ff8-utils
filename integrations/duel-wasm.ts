import { statSync } from 'node:fs';
import asc from 'assemblyscript/asc';
import type { AstroIntegration } from 'astro';

const OUTPUT = 'src/logic/duel.wasm';
const SOURCES = ['assembly/duel.ts', 'asconfig.json', 'pnpm-lock.yaml'];

const timeOf = (file: string) =>
  statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;

/** Compiles the matches of the solver to WebAssembly, if the result is older than its source. */
export const compileDuel = async () => {
  if (timeOf(OUTPUT) > Math.max(...SOURCES.map(timeOf))) return;
  const { error, stderr } = await asc.main([]);
  if (error) throw new Error(`${error.message}\n${stderr}`);
};

/** The setup of Vitest. */
export default compileDuel;

export function duelWasm(): AstroIntegration {
  return {
    name: 'duel-wasm',
    hooks: {
      'astro:config:setup': async ({ addWatchFile, command, config }) => {
        if (command !== 'dev' && command !== 'build') return;
        await compileDuel();
        // A change restarts the development server, which compiles again.
        for (const file of SOURCES) addWatchFile(new URL(file, config.root));
      },
    },
  };
}
