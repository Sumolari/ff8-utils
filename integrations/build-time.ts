import { isDeepStrictEqual } from 'node:util';
import type { AstroIntegration } from 'astro';
import { type Plugin, runnerImport } from 'vite';

// The exports of a file with the name `*.build.ts` are constants that depend only on the data. The
// build runs the file and puts its results in the code for the browser, without the calculation.
// The HTML pages of the build and the unit tests run the same file as normal code.

const BUILD_FILE = /\.build\.ts$/;

/** Writes the results as code. JSON changes some values, for example Infinity and Map. */
export const codeOf = (results: Record<string, unknown>) =>
  Object.entries(results)
    .map(([name, value]) => {
      const text = JSON.stringify(value);
      if (text === undefined || !isDeepStrictEqual(JSON.parse(text), value))
        throw new Error(`JSON cannot contain the value of ${name}.`);
      return `export const ${name} = JSON.parse(${JSON.stringify(text)});`;
    })
    .join('\n');

const buildTimePlugin = (): Plugin => ({
  name: 'build-time',
  enforce: 'pre',
  applyToEnvironment: ({ config }) => config.consumer === 'client',
  load: {
    filter: { id: BUILD_FILE },
    async handler(id) {
      const { module, dependencies } = await runnerImport<
        Record<string, unknown>
      >(id, { configFile: false, resolve: { tsconfigPaths: true } });
      for (const file of dependencies) this.addWatchFile(file);
      return { code: codeOf(module), moduleType: 'js' };
    },
  },
});

export function buildTime(): AstroIntegration {
  return {
    name: 'build-time',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => {
        updateConfig({ vite: { plugins: [buildTimePlugin()] } });
      },
    },
  };
}
