// The names of the game in each language: the texts of the discs, and the texts of the site that have no equal there.

import german from './output/names/de.json' with { type: 'json' };
import english from './output/names/en.json' with { type: 'json' };
import spanish from './output/names/es.json' with { type: 'json' };
import french from './output/names/fr.json' with { type: 'json' };
import italian from './output/names/it.json' with { type: 'json' };
import japanese from './output/names/ja.json' with { type: 'json' };
import germanTexts from './texts/de.json' with { type: 'json' };
import englishTexts from './texts/en.json' with { type: 'json' };
import spanishTexts from './texts/es.json' with { type: 'json' };
import frenchTexts from './texts/fr.json' with { type: 'json' };
import italianTexts from './texts/it.json' with { type: 'json' };
import japaneseTexts from './texts/ja.json' with { type: 'json' };

export const NAME_LANGUAGES = ['en', 'es', 'fr', 'de', 'it', 'ja'] as const;
export type NameLanguage = (typeof NAME_LANGUAGES)[number];

type Names = Record<string, string>;
export interface ShopText {
  name: string;
  /** A short name for the table of all the shops. Without it, the area of the shop. */
  column?: string;
  note?: string;
}
export interface GiftText {
  who: string;
  how: string;
}
type GameNames = Omit<
  typeof spanish,
  'spells' | 'enemies' | 'words' | 'cardPlayers'
>;

/** The wrong letters in the names of the discs. */
const TYPOS: Record<NameLanguage, [wrong: string, right: string][]> = {
  en: [
    ['Disolving', 'Dissolving'],
    ['Megido', 'Megiddo'],
  ],
  es: [['mâs', 'más']],
  fr: [['souffre', 'soufre']],
  de: [
    ['Klasssenzimmer', 'Klassenzimmer'],
    ['Terasse', 'Terrasse'],
    ['Gallerie', 'Galerie'],
  ],
  it: [['X-ATMO92', 'X-ATM092']],
  ja: [],
};

function clean(texts: string[], language: NameLanguage) {
  return texts.map((text) =>
    TYPOS[language].reduce(
      (result, [wrong, right]) => result.replace(wrong, right),
      text.trim(),
    ),
  );
}

const fromDisc = (
  names: typeof spanish,
  language: NameLanguage,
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

const DISC_NAMES: Record<NameLanguage, typeof spanish> = {
  en: english as unknown as typeof spanish,
  es: spanish,
  fr: french as unknown as typeof spanish,
  de: german as unknown as typeof spanish,
  it: italian as unknown as typeof spanish,
  ja: japanese as unknown as typeof spanish,
};

export const GAME_NAMES = Object.fromEntries(
  NAME_LANGUAGES.map((language) => [
    language,
    fromDisc(DISC_NAMES[language], language),
  ]),
) as Record<NameLanguage, GameNames>;

interface SiteTexts {
  /** The names of the story values. */
  events: Names;
  /** Only the enemies with the same name on the disc, or without a name there. */
  enemies: Names;
  playerNames: Names;
  shops: Record<string, ShopText>;
  gifts: Record<string, GiftText>;
  guardianForceHow: Names;
}

/** The texts of the site that the discs do not have. */
export const SITE_TEXTS: Record<NameLanguage, SiteTexts> = {
  en: englishTexts,
  es: spanishTexts,
  fr: frenchTexts,
  de: germanTexts,
  it: italianTexts,
  ja: japaneseTexts,
};

/** The player can never select these enemies: some have no name, and the others are copies. */
const NOT_SELECTABLE = new Set([0, 82, 104, 123, 138, 139, 140, 141, 142]);
export const ENEMY_IDS = spanish.enemies.flatMap((_, id) =>
  NOT_SELECTABLE.has(id) ? [] : [String(id)],
);

const ENEMY_NAMES = Object.fromEntries(
  NAME_LANGUAGES.map((language) => [
    language,
    clean(DISC_NAMES[language].enemies, language),
  ]),
) as Record<NameLanguage, string[]>;

export const enemyName = (id: string, language: NameLanguage) =>
  SITE_TEXTS[language].enemies[id] ?? ENEMY_NAMES[language][Number(id)];
