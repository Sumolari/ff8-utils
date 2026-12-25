export const LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof LANGUAGES)[number];

/** The pages of each section, in the order of the navigation. */
export const PAGES_OF = {
  spells: ['builder', 'spellList', 'best', 'pointList'],
  enemies: ['enemyList'],
  world: ['map', 'zoneList'],
  about: ['about'],
} as const;
export type Section = keyof typeof PAGES_OF;
export type Page = (typeof PAGES_OF)[Section][number];

export const SECTIONS = Object.keys(PAGES_OF) as Section[];
export const PAGES: readonly Page[] = Object.values(PAGES_OF).flat();

export const sectionOf = (page: Page) =>
  SECTIONS.find((section) =>
    (PAGES_OF[section] as readonly Page[]).includes(page),
  ) as Section;

/** The page that opens when the user selects a section. */
export const FIRST_PAGE: Record<Section, Page> = {
  spells: 'spellList',
  enemies: 'enemyList',
  world: 'map',
  about: 'about',
};

export const PATHS: Record<Language, Record<Page, string>> = {
  en: {
    builder: '/en/spells/junction-builder',
    spellList: '/en/spells/list',
    best: '/en/spells/best-junctions',
    pointList: '/en/spells/draw-points',
    enemyList: '/en/enemies/list',
    map: '/en/world/map',
    zoneList: '/en/world/zones',
    about: '/en/about',
  },
  es: {
    builder: '/es/magias/simulador',
    spellList: '/es/magias/lista',
    best: '/es/magias/mejores',
    pointList: '/es/magias/puntos-de-extraccion',
    enemyList: '/es/enemigos/lista',
    map: '/es/mundo/mapa',
    zoneList: '/es/mundo/zonas',
    about: '/es/acerca-de',
  },
};

export const pageAt = (language: Language, pathname: string) =>
  PAGES.find(
    (page) => PATHS[language][page] === pathname.replace(/\.html$/, ''),
  );

export const REDIRECTS: Record<string, string> = {
  '/en': PATHS.en.spellList,
  '/es': PATHS.es.spellList,
  '/en/spells': PATHS.en.spellList,
  '/es/magias': PATHS.es.spellList,
  '/en/enemies': PATHS.en.enemyList,
  '/es/enemigos': PATHS.es.enemyList,
  '/en/world': PATHS.en.map,
  '/es/mundo': PATHS.es.map,
  // The addresses of the previous versions of the site.
  '/en/spells/best-in-slot': PATHS.en.best,
  '/junctions': PATHS.en.spellList,
  '/enlaces': PATHS.es.spellList,
  '/en/junctions': PATHS.en.spellList,
  '/en/junctions/all': PATHS.en.spellList,
  '/en/junctions/best': PATHS.en.best,
  '/en/junctions/builder': PATHS.en.builder,
  '/es/enlaces': PATHS.es.spellList,
  '/es/enlaces/todos': PATHS.es.spellList,
  '/es/enlaces/mejores': PATHS.es.best,
  '/es/enlaces/simulador': PATHS.es.builder,
  '/es/junctions': PATHS.es.spellList,
  '/es/junctions/all': PATHS.es.spellList,
  '/es/junctions/best': PATHS.es.best,
  '/es/junctions/builder': PATHS.es.builder,
};
