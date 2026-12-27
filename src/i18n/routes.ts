export const LANGUAGES = ['en', 'es', 'fr', 'de', 'it', 'ja'] as const;
export type Language = (typeof LANGUAGES)[number];

/** The pages of each section. The address of a page has the name of its section. */
export const PAGES_OF = {
  spells: ['builder', 'spellList', 'best', 'pointList'],
  enemies: ['enemyList'],
  items: ['itemList', 'shopMatrix'],
  guardianForces: ['abilityList', 'gfList', 'team'],
  world: ['map', 'zoneList', 'shopList'],
  cards: ['cardList', 'playerList', 'gameRules', 'arena', 'solver'],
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

/** The entries of each section in the navigation. A page can also be in a second section. */
export const NAVIGATION: Record<Section, readonly Page[]> = {
  ...PAGES_OF,
  spells: [...PAGES_OF.spells, 'team'],
  items: [...PAGES_OF.items, 'shopList'],
  world: ['map', 'zoneList', 'pointList', 'shopList'],
};

/** The page that opens when the user selects a section. */
export const FIRST_PAGE: Record<Section, Page> = {
  spells: 'spellList',
  enemies: 'enemyList',
  items: 'itemList',
  guardianForces: 'gfList',
  world: 'map',
  cards: 'cardList',
  about: 'about',
};

export const PATHS: Record<Language, Record<Page, string>> = {
  en: {
    builder: '/en/spells/junction-builder',
    spellList: '/en/spells/list',
    best: '/en/spells/best-junctions',
    pointList: '/en/spells/draw-points',
    enemyList: '/en/enemies/list',
    itemList: '/en/items/list',
    shopMatrix: '/en/items/where-to-buy',
    abilityList: '/en/guardian-forces/abilities',
    gfList: '/en/guardian-forces/list',
    team: '/en/guardian-forces/team-builder',
    map: '/en/world/map',
    zoneList: '/en/world/zones',
    shopList: '/en/world/shops',
    cardList: '/en/triple-triad/cards',
    playerList: '/en/triple-triad/players',
    gameRules: '/en/triple-triad/rules',
    arena: '/en/triple-triad/simulator',
    solver: '/en/triple-triad/solver',
    about: '/en/about',
  },
  es: {
    builder: '/es/magias/simulador',
    spellList: '/es/magias/lista',
    best: '/es/magias/mejores',
    pointList: '/es/magias/puntos-de-extraccion',
    enemyList: '/es/enemigos/lista',
    itemList: '/es/objetos/lista',
    shopMatrix: '/es/objetos/donde-comprar',
    abilityList: '/es/guardianes-de-la-fuerza/habilidades',
    gfList: '/es/guardianes-de-la-fuerza/lista',
    team: '/es/guardianes-de-la-fuerza/equipo',
    map: '/es/mundo/mapa',
    zoneList: '/es/mundo/zonas',
    shopList: '/es/mundo/tiendas',
    cardList: '/es/triple-triad/cartas',
    playerList: '/es/triple-triad/jugadores',
    gameRules: '/es/triple-triad/reglas',
    arena: '/es/triple-triad/simulador',
    solver: '/es/triple-triad/solucionador',
    about: '/es/acerca-de',
  },
  fr: {
    builder: '/fr/magies/simulateur',
    spellList: '/fr/magies/liste',
    best: '/fr/magies/meilleures',
    pointList: '/fr/magies/sources-de-magie',
    enemyList: '/fr/ennemis/liste',
    itemList: '/fr/objets/liste',
    shopMatrix: '/fr/objets/ou-acheter',
    abilityList: '/fr/g-forces/capacites',
    gfList: '/fr/g-forces/liste',
    team: '/fr/g-forces/equipe',
    map: '/fr/monde/carte',
    zoneList: '/fr/monde/zones',
    shopList: '/fr/monde/boutiques',
    cardList: '/fr/triple-triad/cartes',
    playerList: '/fr/triple-triad/joueurs',
    gameRules: '/fr/triple-triad/regles',
    arena: '/fr/triple-triad/simulateur',
    solver: '/fr/triple-triad/solveur',
    about: '/fr/a-propos',
  },
  de: {
    builder: '/de/zauber/simulator',
    spellList: '/de/zauber/liste',
    best: '/de/zauber/beste',
    pointList: '/de/zauber/draw-punkte',
    enemyList: '/de/gegner/liste',
    itemList: '/de/items/liste',
    shopMatrix: '/de/items/wo-kaufen',
    abilityList: '/de/guardian-forces/abilitys',
    gfList: '/de/guardian-forces/liste',
    team: '/de/guardian-forces/truppe',
    map: '/de/welt/karte',
    zoneList: '/de/welt/zonen',
    shopList: '/de/welt/shops',
    cardList: '/de/triple-triad/karten',
    playerList: '/de/triple-triad/spieler',
    gameRules: '/de/triple-triad/regeln',
    arena: '/de/triple-triad/simulator',
    solver: '/de/triple-triad/loeser',
    about: '/de/ueber',
  },
  it: {
    builder: '/it/magie/simulatore',
    spellList: '/it/magie/lista',
    best: '/it/magie/migliori',
    pointList: '/it/magie/fonti-energetiche',
    enemyList: '/it/nemici/lista',
    itemList: '/it/oggetti/lista',
    shopMatrix: '/it/oggetti/dove-comprare',
    abilityList: '/it/guardian-force/abilita',
    gfList: '/it/guardian-force/lista',
    team: '/it/guardian-force/squadra',
    map: '/it/mondo/mappa',
    zoneList: '/it/mondo/zone',
    shopList: '/it/mondo/negozi',
    cardList: '/it/triple-triad/carte',
    playerList: '/it/triple-triad/giocatori',
    gameRules: '/it/triple-triad/regole',
    arena: '/it/triple-triad/simulatore',
    solver: '/it/triple-triad/risolutore',
    about: '/it/informazioni',
  },
  ja: {
    builder: '/ja/spells/junction-builder',
    spellList: '/ja/spells/list',
    best: '/ja/spells/best-junctions',
    pointList: '/ja/spells/draw-points',
    enemyList: '/ja/enemies/list',
    itemList: '/ja/items/list',
    shopMatrix: '/ja/items/where-to-buy',
    abilityList: '/ja/guardian-forces/abilities',
    gfList: '/ja/guardian-forces/list',
    team: '/ja/guardian-forces/team-builder',
    map: '/ja/world/map',
    zoneList: '/ja/world/zones',
    shopList: '/ja/world/shops',
    cardList: '/ja/triple-triad/cards',
    playerList: '/ja/triple-triad/players',
    gameRules: '/ja/triple-triad/rules',
    arena: '/ja/triple-triad/simulator',
    solver: '/ja/triple-triad/solver',
    about: '/ja/about',
  },
};

export interface Address {
  language: Language;
  page: Page;
}

/** The page of an address of the site, in any language. */
export const addressOf = (pathname: string): Address | undefined => {
  const path = pathname.replace(/\.html$/, '');
  return LANGUAGES.flatMap((language) =>
    PAGES.filter((page) => PATHS[language][page] === path).map((page) => ({
      language,
      page,
    })),
  )[0];
};

export const REDIRECTS: Record<string, string> = {
  '/en': PATHS.en.spellList,
  '/es': PATHS.es.spellList,
  '/en/spells': PATHS.en.spellList,
  '/es/magias': PATHS.es.spellList,
  '/en/enemies': PATHS.en.enemyList,
  '/es/enemigos': PATHS.es.enemyList,
  '/en/items': PATHS.en.itemList,
  '/es/objetos': PATHS.es.itemList,
  '/en/guardian-forces': PATHS.en.gfList,
  '/es/guardianes-de-la-fuerza': PATHS.es.gfList,
  '/en/world': PATHS.en.map,
  '/es/mundo': PATHS.es.map,
  '/en/triple-triad': PATHS.en.cardList,
  '/es/triple-triad': PATHS.es.cardList,
  '/fr': PATHS.fr.spellList,
  '/fr/magies': PATHS.fr.spellList,
  '/fr/ennemis': PATHS.fr.enemyList,
  '/fr/objets': PATHS.fr.itemList,
  '/fr/g-forces': PATHS.fr.gfList,
  '/fr/monde': PATHS.fr.map,
  '/fr/triple-triad': PATHS.fr.cardList,
  '/de': PATHS.de.spellList,
  '/de/zauber': PATHS.de.spellList,
  '/de/gegner': PATHS.de.enemyList,
  '/de/items': PATHS.de.itemList,
  '/de/guardian-forces': PATHS.de.gfList,
  '/de/welt': PATHS.de.map,
  '/de/triple-triad': PATHS.de.cardList,
  '/it': PATHS.it.spellList,
  '/it/magie': PATHS.it.spellList,
  '/it/nemici': PATHS.it.enemyList,
  '/it/oggetti': PATHS.it.itemList,
  '/it/guardian-force': PATHS.it.gfList,
  '/it/mondo': PATHS.it.map,
  '/it/triple-triad': PATHS.it.cardList,
  '/ja': PATHS.ja.spellList,
  '/ja/spells': PATHS.ja.spellList,
  '/ja/enemies': PATHS.ja.enemyList,
  '/ja/items': PATHS.ja.itemList,
  '/ja/guardian-forces': PATHS.ja.gfList,
  '/ja/world': PATHS.ja.map,
  '/ja/triple-triad': PATHS.ja.cardList,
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
