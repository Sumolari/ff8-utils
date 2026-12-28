import type { AstroIntegration } from 'astro';

// `client:load` runs the code of the page and connects it to the HTML in one long task, and the
// browser cannot answer the user during it. `client:start` does the same in two tasks.

export function startDirective(): AstroIntegration {
  return {
    name: 'start-directive',
    hooks: {
      'astro:config:setup': ({ addClientDirective }) =>
        addClientDirective({
          name: 'start',
          entrypoint: new URL('./start-directive.client.ts', import.meta.url),
        }),
    },
  };
}
