import { expect, it } from 'vitest';
import {
  ENEMY_IDS,
  enemyName,
  GAME_NAMES,
  NAME_LANGUAGES,
  SITE_TEXTS,
} from './game-names.mts';
import german from './output/names/de.json' with { type: 'json' };
import english from './output/names/en.json' with { type: 'json' };
import spanish from './output/names/es.json' with { type: 'json' };
import french from './output/names/fr.json' with { type: 'json' };
import italian from './output/names/it.json' with { type: 'json' };
import japanese from './output/names/ja.json' with { type: 'json' };

// The names of some Japanese card players have letters that only one field uses.
const { cardPlayers, ...japaneseNames } = japanese;
const DISCS = {
  en: english,
  es: spanish,
  fr: french,
  de: german,
  it: italian,
  ja: { ...japaneseNames, cardPlayers: {} },
};

it.each(Object.entries(DISCS))(
  'the names of the %s disc have no unknown letters',
  (_, names) => {
    expect(JSON.stringify(names)).not.toContain('\ufffd');
  },
);

it.each(Object.entries(DISCS))(
  'the lists of the %s disc have the same IDs as the Spanish lists',
  (_, names) => {
    // These two lists come from the text of the dialogues, so they change with the language.
    const { words, cardPlayers, ...lists } = names;
    for (const [name, list] of Object.entries(lists))
      expect(list, name).toHaveLength(
        spanish[name as keyof typeof lists].length,
      );
  },
);

it('the wrong letters of the discs are corrected', () => {
  const places = [GAME_NAMES.es, GAME_NAMES.fr, GAME_NAMES.de].map((names) =>
    JSON.stringify(names.places),
  );
  expect(places.join()).not.toMatch(/mâs|souffre|Klasssen|Terasse|Gallerie/);
});

it.each(NAME_LANGUAGES)(
  'the texts of the site are complete (%s)',
  (language) => {
    const { events, enemies, ...texts } = SITE_TEXTS[language];
    const { events: _, enemies: __, ...english } = SITE_TEXTS.en;
    const idsOf = (lists: Record<string, object>) =>
      Object.entries(lists).map(([name, list]) => [
        name,
        Object.keys(list).sort(),
      ]);
    expect(idsOf(texts)).toEqual(idsOf(english));
  },
);

it.each(NAME_LANGUAGES)('each enemy has a different name (%s)', (language) => {
  const names = ENEMY_IDS.map((id) => enemyName(id, language));
  expect(names).not.toContain('');
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});
