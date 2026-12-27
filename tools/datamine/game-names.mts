// The names of the game in each language: the texts of the discs, and the texts of the site that have no equal there.

import englishNames from './english-names.json' with { type: 'json' };
import { GIFTS, SHOPS, type Text } from './item-sources.mts';
import german from './output/names/de.json' with { type: 'json' };
import spanish from './output/names/es.json' with { type: 'json' };
import french from './output/names/fr.json' with { type: 'json' };
import storyNames from './story-names.json' with { type: 'json' };
import germanTexts from './texts/de.json' with { type: 'json' };
import frenchTexts from './texts/fr.json' with { type: 'json' };

/** The languages of the site. The English names do not come from a disc. */
export const NAME_LANGUAGES = ['en', 'es', 'fr', 'de'] as const;
export type NameLanguage = (typeof NAME_LANGUAGES)[number];
type DiscLanguage = Exclude<NameLanguage, 'en'>;

type Names = Record<string, string>;
export interface ShopText {
  name: string;
  column?: string;
  note?: string;
}
export interface GiftText {
  who: string;
  how: string;
}
interface GameNames {
  items: Names | string[];
  itemDescriptions: Names | string[];
  weapons: string[];
  cards: Names | string[];
  places: Names | string[];
  enemyAttacks: Names | string[];
  abilities: string[];
  abilityDescriptions: string[];
  guardianForces: string[];
  guardianForceAttacks: string[];
  guardianForceDescriptions: string[];
}

/** The wrong letters in the names of the discs. */
const TYPOS: Record<DiscLanguage, [wrong: string, right: string][]> = {
  es: [['mâs', 'más']],
  fr: [['souffre', 'soufre']],
  de: [
    ['Klasssenzimmer', 'Klassenzimmer'],
    ['Terasse', 'Terrasse'],
    ['Gallerie', 'Galerie'],
  ],
};

function clean(texts: string[], language: DiscLanguage) {
  return texts.map((text) =>
    TYPOS[language].reduce(
      (result, [wrong, right]) => result.replace(wrong, right),
      text.trim(),
    ),
  );
}

const fromDisc = (
  names: typeof spanish,
  language: DiscLanguage,
): GameNames => ({
  items: clean(names.items, language),
  itemDescriptions: clean(names.itemDescriptions, language),
  weapons: clean(names.weapons, language),
  cards: clean(names.cards, language),
  places: clean(names.places, language),
  enemyAttacks: clean(names.enemyAttacks, language),
  abilities: clean(names.abilities, language),
  abilityDescriptions: clean(names.abilityDescriptions, language),
  guardianForces: clean(names.guardianForces, language),
  guardianForceAttacks: clean(names.guardianForceAttacks, language),
  guardianForceDescriptions: clean(names.guardianForceDescriptions, language),
});

const DISC_NAMES: Record<DiscLanguage, typeof spanish> = {
  es: spanish,
  fr: french as unknown as typeof spanish,
  de: german as unknown as typeof spanish,
};

export const GAME_NAMES: Record<NameLanguage, GameNames> = {
  en: { ...englishNames, enemyAttacks: englishNames.attacks },
  es: fromDisc(DISC_NAMES.es, 'es'),
  fr: fromDisc(DISC_NAMES.fr, 'fr'),
  de: fromDisc(DISC_NAMES.de, 'de'),
};

interface EnemyName {
  en: string;
  es?: string;
}
const ENEMIES: Record<string, EnemyName> = englishNames.enemies;

/** Some enemies have the same name on the disc, or no name. */
export function enemyName(id: string, language: NameLanguage): string {
  const own = ENEMIES[id];
  if (language === 'en') return own.en;
  const special: Names | undefined =
    language === 'es' ? undefined : TRANSLATIONS[language].enemies;
  return (
    (language === 'es' ? own.es : special?.[id]) ??
    DISC_NAMES[language].enemies[Number(id)].trim()
  );
}

interface Translation {
  events: Names;
  enemies: Names;
  playerNames: Names;
  shops: Record<string, ShopText>;
  gifts: Record<string, GiftText>;
  guardianForceHow: Names;
}

/** The descriptions of the site. The English and Spanish ones are next to the data that they describe. */
export const TRANSLATIONS: Record<'fr' | 'de', Translation> = {
  fr: frenchTexts,
  de: germanTexts,
};

export const isTranslated = (language: NameLanguage): language is 'fr' | 'de' =>
  language in TRANSLATIONS;

const EVENTS: Record<string, Text> = storyNames;

export const eventName = (story: number, language: NameLanguage) =>
  isTranslated(language)
    ? TRANSLATIONS[language].events[story]
    : EVENTS[story][language];

export const shopTexts = (language: NameLanguage): Record<string, ShopText> =>
  isTranslated(language)
    ? TRANSLATIONS[language].shops
    : Object.fromEntries(
        SHOPS.map(({ id, name, column, note }) => [
          id,
          {
            name: name[language],
            ...(column && { column: column[language] }),
            ...(note && { note: note[language] }),
          },
        ]),
      );

export const giftTexts = (language: NameLanguage): Record<string, GiftText> =>
  isTranslated(language)
    ? TRANSLATIONS[language].gifts
    : Object.fromEntries(
        GIFTS.map(({ id, who, how }) => [
          id,
          { who: who[language], how: how[language] },
        ]),
      );
