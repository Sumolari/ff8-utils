import { expect, it } from 'vitest';
import { GAME_NAMES } from './game-names.mts';
import german from './output/names/de.json' with { type: 'json' };
import spanish from './output/names/es.json' with { type: 'json' };
import french from './output/names/fr.json' with { type: 'json' };

const DISCS = { es: spanish, fr: french, de: german };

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
