export const LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof LANGUAGES)[number];

export const PAGES = ['builder', 'all', 'best', 'about'] as const;
export type Page = (typeof PAGES)[number];

export const PATHS: Record<Language, Record<Page, string>> = {
  en: {
    builder: '/en/junctions/builder',
    all: '/en/junctions/all',
    best: '/en/junctions/best',
    about: '/en/about',
  },
  es: {
    builder: '/es/enlaces/simulador',
    all: '/es/enlaces/todos',
    best: '/es/enlaces/mejores',
    about: '/es/acerca-de',
  },
};

export const pageAt = (language: Language, pathname: string) =>
  PAGES.find(
    (page) => PATHS[language][page] === pathname.replace(/\.html$/, ''),
  );

export const REDIRECTS: Record<string, string> = {
  '/en': PATHS.en.all,
  '/es': PATHS.es.all,
  '/junctions': PATHS.en.all,
  '/enlaces': PATHS.es.all,
  '/en/junctions': PATHS.en.all,
  '/es/enlaces': PATHS.es.all,
  '/es/junctions': PATHS.es.all,
  '/es/junctions/all': PATHS.es.all,
  '/es/junctions/best': PATHS.es.best,
  '/es/junctions/builder': PATHS.es.builder,
};
