import type { ClientDirective } from 'astro';

const start: ClientDirective = async (load) => {
  const hydrate = await load();
  await window.pageReady;
  await new Promise((resolve) => setTimeout(resolve));
  await hydrate();
};

export default start;
