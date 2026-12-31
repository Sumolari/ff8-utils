// Make the enemy data, the 3D models, the portraits and the game names that the site uses, from the output of extract.mts.
// Usage: node site.mts
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { Edition } from '../../src/logic/edition.ts';
import { differences, type Patch } from '../../src/logic/patch.ts';
import type { Behavior, Use } from '../../src/models/script.ts';
import { DISC_STORY } from './access.mts';
import {
  appearances,
  battleStory,
  encounterType,
  PARTIES,
  periodsOf,
} from './availability.mts';
import { allSteps, behaviorsOf } from './behavior.mts';
import {
  EDITIONS,
  FIRST_LANGUAGE,
  LANGUAGE_VARIABLE,
  OUTPUT,
  ofEdition,
  ownFilesOf,
} from './editions.mts';
import type { EnemyScript } from './enemy-scripts.mts';
import {
  ENEMY_IDS,
  enemyName,
  GAME_NAMES,
  NAME_LANGUAGES,
  type NameLanguage,
  SITE_TEXTS,
} from './game-names.mts';
import cardShapesJson from './output/card-shapes.json' with { type: 'json' };
import characterStatsJson from './output/character-stats.json' with {
  type: 'json',
};
import chocoboForestsJson from './output/chocobo-forests.json' with {
  type: 'json',
};
import chocoboRoutesJson from './output/chocobo-routes.json' with {
  type: 'json',
};
import monstersJson from './output/enemies.json' with { type: 'json' };
import attacksJson from './output/enemy-attacks.json' with { type: 'json' };
import scriptsJson from './output/enemy-scripts.json' with { type: 'json' };
import junctionsJson from './output/junctions.json' with { type: 'json' };
import spanishNames from './output/names/es.json' with { type: 'json' };
import timelineJson from './output/timeline.json' with { type: 'json' };
import remasteredShapes from './remastered-shapes.json' with { type: 'json' };
import { PLAYER_MODELS, siteCards } from './site-cards.mts';
import {
  GF_IDS,
  guardianForceNames,
  siteGuardianForces,
} from './site-guardian-forces.mts';
import { GIVER_MODELS, itemNames, siteItems } from './site-items.mts';
import { enemyPlaces, sitePlaces } from './site-places.mts';
import { SUMMONS } from './summons.mts';
import type { Ability, ItemEntry, Monster } from './tables.mts';
import { LEVELS, SPELL_KEYS } from './tables.mts';

const cardShapes = ofEdition('card-shapes', cardShapesJson);
const characterStats = ofEdition('character-stats', characterStatsJson);
const chocoboForests = ofEdition('chocobo-forests', chocoboForestsJson);
const chocoboRoutes = ofEdition('chocobo-routes', chocoboRoutesJson);
const monsters = ofEdition('enemies', monstersJson);
const attacks = ofEdition('enemy-attacks', attacksJson);
const scripts = ofEdition('enemy-scripts', scriptsJson);
const junctions = ofEdition('junctions', junctionsJson);
const timeline = ofEdition('timeline', timelineJson);

/** The last attacks with a name have only their number in it. */
const NUMBER_NAME = /^A\d+$/;
const NAMED_ATTACKS = new Set(
  GAME_NAMES.en.enemyAttacks.flatMap((name, id) =>
    name && !NUMBER_NAME.test(name) ? [id] : [],
  ),
);
const SCRIPTS = scripts as unknown as Record<string, EnemyScript>;
const MONSTERS = monsters as unknown as Record<string, Monster>;
const APPEARANCES = appearances();

const FIRST_GF_DRAW = 64;
/** The site has icons and names only for the statuses that junctions can give. */
const SITE_STATUSES =
  'berserk confuse darkness death drain petrify poison silence sleep slow stop zombie'.split(
    ' ',
  );

const modelOf = (id: string) =>
  join(import.meta.dirname, `output/models/${id}.glb`);

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
/** The English names make the IDs of the enemies on the site. */
const ENEMY_KEYS: Record<string, string> = Object.fromEntries(
  ENEMY_IDS.map((id) => [id, slug(enemyName(id, 'en'))]),
);

const drawName = (id: number) =>
  id < FIRST_GF_DRAW ? SPELL_KEYS[id - 1] : GF_IDS[id - FIRST_GF_DRAW];

/** The four entries of a level group can be equal: [item, smallest amount, largest amount]. */
function itemsOf(entries: ItemEntry[]) {
  return [...new Set(entries.map(([item]) => item))].map((item) => {
    const amounts = entries
      .filter(([other]) => other === item)
      .map(([, amount]) => amount);
    return [item, Math.min(...amounts), Math.max(...amounts)];
  });
}

const pick = (
  values: Record<string, number>,
  isUseful: (name: string, value: number) => boolean,
) =>
  Object.fromEntries(
    Object.entries(values).filter(([name, value]) => isUseful(name, value)),
  );

function siteEnemy(id: string) {
  const enemy = MONSTERS[id];
  const found = APPEARANCES.get(Number(id)) ?? [];
  return {
    stats: enemy.stats,
    appearances: found,
    levelGroups: [1, enemy.mediumLevel, enemy.highLevel],
    elements: pick(enemy.elements, (_, damage) => damage !== 100),
    statuses: pick(
      enemy.statuses,
      (name, resistance) => SITE_STATUSES.includes(name) && resistance < 100,
    ),
    draw: LEVELS.map((level) => enemy.draw[level].map(drawName)),
    mug: LEVELS.map((level) =>
      enemy.mugRate ? itemsOf(enemy.mug[level]) : [],
    ),
    drop: LEVELS.map((level) => itemsOf(enemy.drop[level])),
    cards: [
      ...new Set(Object.values(enemy.cards).filter((card) => card !== null)),
    ],
    encounter: encounterType(Number(id)),
    periods: found.length ? periodsOf(Number(id), found[0][0]) : undefined,
    hasModel: existsSync(modelOf(id)),
  };
}

/** Some enemies have their own attack for a spell of the player. The game has the same name for both. */
const spellOfAttack = (id: number) =>
  SPELL_KEYS[spanishNames.spells.indexOf(spanishNames.enemyAttacks[id]) - 1];

/** An attack without a name shows its type. Without a type, it is only an animation. */
function abilityKey(ability: Ability | null | undefined): string | null {
  if (!ability) return null;
  const { type, id } = ability;
  if (type === 'spell') return `spell:${SPELL_KEYS[id - 1]}`;
  if (type === 'attack' && spellOfAttack(id))
    return `spell:${spellOfAttack(id)}`;
  if (type === 'item' || NAMED_ATTACKS.has(id)) return `${type}:${id}`;
  const { kind } = attacks[id];
  return kind === 'other' ? null : kind;
}

function useOf(id: string, line: number): Use | null {
  const { abilities } = MONSTERS[id];
  const use = LEVELS.map((level) => abilityKey(abilities[level][line])) as Use;
  return use.some(Boolean) ? use : null;
}

/** The scripts of the enemies of the site. The names of the enemies replace their numbers. */
function siteScripts(): Record<string, Behavior> {
  const ids = ENEMY_IDS.filter((id) => id in SCRIPTS);
  const behaviors = behaviorsOf(
    ids.map((id) => [SCRIPTS[id], (line) => useOf(id, line)]),
  );
  const all = Object.fromEntries(
    ids.map((id, i) => [ENEMY_KEYS[id], behaviors[i]]),
  );
  return JSON.parse(JSON.stringify(all), (key, value) => {
    if (key !== 'enemy') return value;
    return value in ENEMY_KEYS ? ENEMY_KEYS[value] : null;
  });
}

/** When each battle in the conditions of the scripts occurs. */
function scriptBattles(behaviors: Behavior[]) {
  const numbers = behaviors
    .flatMap((own) => Object.values(own))
    .flatMap((own) => [...allSteps(own)])
    .flatMap((step) => ('if' in step ? step.if : []))
    .flatMap(({ when = [] }) => when)
    .filter(({ type }) => type === 'battle')
    .map(({ value }) => Number(value));
  return Object.fromEntries(
    [...new Set(numbers)].map((battle) => [battle, battleStory(battle)]),
  );
}

export const MODEL_FOLDER = 'public/models/enemies';

/** Return the source file of each 3D model of the site. */
export function siteModels(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(ENEMY_KEYS)
      .filter(([id]) => existsSync(modelOf(id)))
      .map(([id, key]) => [`${MODEL_FOLDER}/${key}.glb`, modelOf(id)]),
  );
}

export const CHARACTER_FOLDER = 'public/models/characters';

/** Return the source file of the 3D model of each character that gives an item or plays cards. */
export const siteCharacters = (): Record<string, string> =>
  Object.fromEntries(
    [...new Set([...GIVER_MODELS, ...PLAYER_MODELS])].map((name) => [
      `${CHARACTER_FOLDER}/${name}.glb`,
      join(import.meta.dirname, `output/characters/${name}.glb`),
    ]),
  );

export const GF_FOLDER = 'public/models/guardian-forces';

/** Return the source file of the 3D model of each Guardian Force that is not also an enemy. */
export const siteSummons = (): Record<string, string> =>
  Object.fromEntries(
    Object.keys(SUMMONS)
      .sort()
      .map((name) => [
        `${GF_FOLDER}/${name}.glb`,
        join(import.meta.dirname, `output/guardian-forces/${name}.glb`),
      ]),
  );

export const PORTRAIT_FOLDER = 'public/portraits';

/** Return the source file of the portrait of each character in the parties and in the scripts. */
export function sitePortraits(): Record<string, string> {
  const inScripts = JSON.stringify(siteScripts()).matchAll(
    /"character":"(\w+)"/g,
  );
  const members = new Set([
    ...PARTIES.flatMap((party) => party.members.split(' ')).filter(Boolean),
    ...[...inScripts].map(([, name]) => name),
  ]);
  return Object.fromEntries(
    [...members]
      .sort()
      .map((name) => [
        `${PORTRAIT_FOLDER}/${name}.png`,
        join(import.meta.dirname, `output/portraits/${name}.png`),
      ]),
  );
}

/** The story values that add an enemy, and the start of each disc. */
function storyPoints(): Record<string, number[]> {
  const additions = [...APPEARANCES]
    .filter(([enemy]) => enemy in ENEMY_KEYS)
    .map(([, list]) => list[0][0]);
  return Object.fromEntries(
    DISC_STORY.map(({ disc, first, last }) => [
      disc,
      [...new Set([first, ...additions])]
        .filter((story) => story >= first && story <= last)
        .sort((a, b) => a - b),
    ]),
  );
}

export function siteFiles(): Record<string, object> {
  const ids = ENEMY_IDS;
  const enemies = Object.fromEntries(
    ids.map((id) => [ENEMY_KEYS[id], siteEnemy(id)]),
  );
  const places = Object.fromEntries(
    ids.map((id) => {
      const { appearances: found, periods } = siteEnemy(id);
      return [
        ENEMY_KEYS[id],
        found.length ? enemyPlaces(id, periods ?? [[found[0][0]]]) : [],
      ];
    }),
  );
  const behaviors = siteScripts();
  const {
    zones,
    points: drawPoints,
    scenes,
    ...map
  } = sitePlaces((id) => ENEMY_KEYS[id]);
  const { items, shops, gifts } = siteItems();
  const cardData = siteCards((id) => ENEMY_KEYS[id]);
  const periods = [
    ...zones,
    ...drawPoints,
    ...shops.shops,
    ...gifts.gifts,
    ...gifts.gifts.flatMap((gift) => gift.items),
    ...cardData.players,
    ...Object.values(places).flat(),
  ].flatMap((entry) => entry.periods ?? []);
  const cards = new Set(cardData.cards.keys());
  const byId = (used: Set<number>, name: (id: number) => string) =>
    Object.fromEntries([...used].map((id) => [id, name(id)]));
  const points = storyPoints();
  const discStarts = DISC_STORY.map(({ first }) => first);
  const events = [
    ...new Set([
      ...Object.values(points).flat(),
      ...PARTIES.map(({ rule }) => rule.from),
      ...periods.flat().filter((story) => story !== undefined),
    ]),
  ]
    .filter((story) => !discStarts.includes(story))
    .sort((a, b) => a - b);
  const names = (language: NameLanguage) => {
    const game = GAME_NAMES[language];
    const nameIn = (texts: string[]) => (id: number) => texts[id];
    return {
      enemies: Object.fromEntries(
        ids.map((id) => [ENEMY_KEYS[id], enemyName(id, language)]),
      ),
      ...guardianForceNames(language),
      items: byId(new Set(items.items.map(({ id }) => id)), nameIn(game.items)),
      ...itemNames(language),
      cards: byId(cards, nameIn(game.cards)),
      playerNames: SITE_TEXTS[language].playerNames,
      attacks: byId(NAMED_ATTACKS, nameIn(game.enemyAttacks)),
      places: byId(new Set(zones.map(({ id }) => id)), nameIn(game.places)),
      events: byId(
        new Set(events),
        (story) => SITE_TEXTS[language].events[story],
      ),
    };
  };
  return {
    'src/data/enemies.json': enemies,
    'src/data/enemy-places.json': places,
    'src/data/enemy-scripts.json': behaviors,
    'src/data/zones.json': zones,
    'src/data/points.json': drawPoints,
    'src/data/map.json': map,
    'src/data/scenes.json': scenes,
    'src/data/items.json': items,
    'src/data/shops.json': shops,
    'src/data/gifts.json': gifts,
    'src/data/cards.json': cardData,
    'src/data/card-shapes.json': {
      original: cardShapes,
      remastered: remasteredShapes,
    },
    'src/data/chocobo-forests.json': chocoboForests,
    'src/data/chocobo-routes.json': chocoboRoutes,
    'src/data/guardian-forces.json': siteGuardianForces((id) => ENEMY_KEYS[id]),
    'src/data/character-stats.json': {
      ...characterStats,
      evasion: Object.fromEntries(
        Object.entries(junctions).map(([spell, { eva }]) => [spell, eva]),
      ),
    },
    'src/data/story.json': {
      points,
      timeline: timeline.map(({ story }) => story),
      parties: PARTIES.map(({ rule, members }) => ({
        from: rule.from,
        members: members.split(' ').filter(Boolean),
      })),
      battles: scriptBattles(Object.values(behaviors)),
    },
    ...Object.fromEntries(
      NAME_LANGUAGES.map((language) => [
        `src/i18n/names/${language}.json`,
        names(language),
      ]),
    ),
  };
}

const DATA_FILE = /^src\/data\/(.+)\.json$/;
/** The files of src/data for the language of this process. */
const dataFiles = () =>
  Object.fromEntries(
    Object.entries(siteFiles()).flatMap(([path, content]) => {
      const [, name] = DATA_FILE.exec(path) ?? [];
      return name ? [[name, content]] : [];
    }),
  );
const ONLY_DATA = '--data';
const dataOf = (language: NameLanguage): Record<string, object> =>
  JSON.parse(
    execFileSync(
      process.execPath,
      ['--no-warnings', import.meta.filename, ONLY_DATA],
      {
        encoding: 'utf8',
        env: { ...process.env, [LANGUAGE_VARIABLE]: language },
        maxBuffer: 2 ** 26,
      },
    ),
  );

const siteModelNames = () =>
  new Map(
    Object.entries({ ...siteModels(), ...siteCharacters() }).map(
      ([path, source]) => [
        relative(OUTPUT, source),
        path.replace('public/models/', '').replace('.glb', ''),
      ],
    ),
  );

/** The pictures of the output that are a part of a larger image of the site. */
const SHEETS = new Set(['cards', 'weapons']);

/** What is different on the discs of each language. */
export function siteEditions(): Record<string, Edition> {
  const first = dataOf(FIRST_LANGUAGE);
  const models = siteModelNames();
  return Object.fromEntries(
    NAME_LANGUAGES.map((language): [string, Edition] => {
      const files = ownFilesOf(language);
      const own = language === FIRST_LANGUAGE ? first : dataOf(language);
      return [
        `src/data/editions/${language}.json`,
        {
          language,
          data: Object.fromEntries(
            Object.entries(own)
              .map(([name, data]): [string, Patch] => [
                name,
                differences(first[name], data),
              ])
              .filter(([, patch]) => Object.keys(patch).length),
          ),
          pictures: files
            .map((path) => /^pictures\/(.+)\.png$/.exec(path)?.[1] ?? '')
            .filter((name) => name in own.scenes || SHEETS.has(name)),
          models: files.flatMap((path) => models.get(path) ?? []),
        },
      ];
    }),
  );
}

/** The source file of each 3D model that is different in a language. */
export const editionModels = (): Record<string, string> => {
  const models = siteModelNames();
  return Object.fromEntries(
    NAME_LANGUAGES.flatMap((language) =>
      ownFilesOf(language).flatMap((path) => {
        const name = models.get(path);
        return name
          ? [
              [
                `public/models/${language}/${name}.glb`,
                join(EDITIONS, language, path),
              ],
            ]
          : [];
      }),
    ),
  );
};

if (process.argv.includes(ONLY_DATA)) {
  process.stdout.write(JSON.stringify(dataFiles()));
} else if (import.meta.main) {
  const inProject = (path: string) => join(import.meta.dirname, '../..', path);
  for (const [path, content] of Object.entries({
    ...siteFiles(),
    ...siteEditions(),
  }))
    writeFileSync(inProject(path), `${JSON.stringify(content)}\n`);
  for (const [path, source] of Object.entries({
    ...siteModels(),
    ...siteCharacters(),
    ...siteSummons(),
    ...sitePortraits(),
    ...editionModels(),
  })) {
    mkdirSync(dirname(inProject(path)), { recursive: true });
    copyFileSync(source, inProject(path));
  }
}
