// Make the enemy data, the 3D models, the portraits and the game names that the site uses, from the output of extract.mts.
// Usage: node site.mts
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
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
import type { EnemyScript } from './enemy-scripts.mts';
import englishNames from './english-names.json' with { type: 'json' };
import monsters from './output/enemies.json' with { type: 'json' };
import attacks from './output/enemy-attacks.json' with { type: 'json' };
import scripts from './output/enemy-scripts.json' with { type: 'json' };
import spanishNames from './output/names.json' with { type: 'json' };
import timeline from './output/timeline.json' with { type: 'json' };
import { GIVER_MODELS, itemNames, siteItems } from './site-items.mts';
import { enemyPlaces, sitePlaces } from './site-places.mts';
import storyNames from './story-names.json' with { type: 'json' };
import type { Ability, ItemEntry, Monster } from './tables.mts';
import { LEVELS, SPELL_KEYS } from './tables.mts';

interface TwoNames {
  en: string;
  es?: string;
}

const ENEMY_NAMES: Record<string, TwoNames> = englishNames.enemies;
const GF_NAMES: Record<string, TwoNames> = englishNames.guardianForces;
const ITEM_NAMES: Record<string, string> = englishNames.items;
const CARD_NAMES: Record<string, string> = englishNames.cards;
const ATTACK_NAMES: Record<string, string> = englishNames.attacks;
const PLACE_NAMES: Record<string, string> = englishNames.places;
const SCRIPTS = scripts as unknown as Record<string, EnemyScript>;
const MONSTERS = monsters as unknown as Record<string, Monster>;
const STORY_NAMES: Record<string, TwoNames> = storyNames;
const APPEARANCES = appearances();

/** The Spanish disc has some letters with a wrong accent. */
const spanishPlace = (id: number) =>
  spanishNames.places[id].trim().replace('mâs', 'más');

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

const drawName = (id: number) =>
  id < FIRST_GF_DRAW ? SPELL_KEYS[id - 1] : slug(GF_NAMES[id].en);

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
  if (type === 'item' || id in ATTACK_NAMES) return `${type}:${id}`;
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
  const ids = Object.keys(ENEMY_NAMES).filter((id) => id in SCRIPTS);
  const behaviors = behaviorsOf(
    ids.map((id) => [SCRIPTS[id], (line) => useOf(id, line)]),
  );
  const all = Object.fromEntries(
    ids.map((id, i) => [slug(ENEMY_NAMES[id].en), behaviors[i]]),
  );
  return JSON.parse(JSON.stringify(all), (key, value) => {
    if (key !== 'enemy') return value;
    return value in ENEMY_NAMES ? slug(ENEMY_NAMES[value].en) : null;
  });
}

/** The items and cards that the enemies use, give or answer in their scripts. */
function scriptObjects(behaviors: Behavior[]) {
  const steps = behaviors
    .flatMap((own) => Object.values(own))
    .flatMap((own) => [...allSteps(own)]);
  const used = steps
    .flatMap((step) => ('use' in step ? step.use : []))
    .filter((key) => key?.startsWith('item:'))
    .map((key) => key?.slice('item:'.length));
  const given = (action: string) =>
    steps.flatMap((step) =>
      'do' in step && step.do === action ? [step.value] : [],
    );
  const answered = steps
    .flatMap((step) => ('if' in step ? step.if : []))
    .flatMap(({ when = [] }) => when)
    .filter(({ type }) => type === 'attackItem')
    .map(({ value }) => value);
  return {
    items: [...used, ...given('giveItem'), ...answered].map(Number),
    cards: given('giveCard').map(Number),
  };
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
    Object.entries(ENEMY_NAMES)
      .filter(([id]) => existsSync(modelOf(id)))
      .map(([id, { en }]) => [`${MODEL_FOLDER}/${slug(en)}.glb`, modelOf(id)]),
  );
}

export const CHARACTER_FOLDER = 'public/models/characters';

/** Return the source file of the 3D model of each character that gives an item. */
export const siteCharacters = (): Record<string, string> =>
  Object.fromEntries(
    GIVER_MODELS.map((name) => [
      `${CHARACTER_FOLDER}/${name}.glb`,
      join(import.meta.dirname, `output/characters/${name}.glb`),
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
    .filter(([enemy]) => enemy in ENEMY_NAMES)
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
  const ids = Object.keys(ENEMY_NAMES);
  const enemies = Object.fromEntries(
    ids.map((id) => [slug(ENEMY_NAMES[id].en), siteEnemy(id)]),
  );
  const all = Object.values(enemies);
  const places = Object.fromEntries(
    ids.map((id) => {
      const { appearances: found, periods } = siteEnemy(id);
      return [
        slug(ENEMY_NAMES[id].en),
        found.length ? enemyPlaces(id, periods ?? [[found[0][0]]]) : [],
      ];
    }),
  );
  const behaviors = siteScripts();
  const inScripts = scriptObjects(Object.values(behaviors));
  const {
    zones,
    points: drawPoints,
    ...map
  } = sitePlaces((id) => slug(ENEMY_NAMES[id].en));
  const { items, shops, gifts } = siteItems();
  const periods = [
    ...zones,
    ...drawPoints,
    ...shops.shops,
    ...gifts.gifts,
    ...gifts.gifts.flatMap((gift) => gift.items),
    ...Object.values(places).flat(),
  ].flatMap((entry) => entry.periods ?? []);
  const cards = new Set([
    ...all.flatMap((enemy) => enemy.cards),
    ...inScripts.cards,
    ...items.refinements.flatMap(({ from }) =>
      from.type === 'card' ? [Number(from.id)] : [],
    ),
    ...gifts.gifts.flatMap((gift) => gift.cards?.map(({ card }) => card) ?? []),
  ]);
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
  const names = (language: 'en' | 'es') => ({
    enemies: Object.fromEntries(
      ids.map((id) => {
        const own = ENEMY_NAMES[id];
        const name = language === 'en' ? own.en : (own.es ?? MONSTERS[id].name);
        return [slug(own.en), name];
      }),
    ),
    guardianForces: Object.fromEntries(
      Object.values(GF_NAMES).map((own) => [
        slug(own.en),
        own[language] ?? own.en,
      ]),
    ),
    items: byId(new Set(items.items.map(({ id }) => id)), (id) =>
      language === 'en' ? ITEM_NAMES[id] : spanishNames.items[id],
    ),
    ...itemNames(language),
    cards: byId(cards, (id) =>
      language === 'en' ? CARD_NAMES[id] : spanishNames.cards[id],
    ),
    attacks: Object.fromEntries(
      Object.entries(ATTACK_NAMES).map(([id, name]) => [
        id,
        language === 'en' ? name : spanishNames.enemyAttacks[Number(id)].trim(),
      ]),
    ),
    places: Object.fromEntries(
      zones.map(({ id }) => [
        id,
        language === 'en' ? PLACE_NAMES[id] : spanishPlace(id),
      ]),
    ),
    events: Object.fromEntries(
      events.map((story) => [story, STORY_NAMES[story][language]]),
    ),
  });
  return {
    'src/data/enemies.json': enemies,
    'src/data/enemy-places.json': places,
    'src/data/enemy-scripts.json': behaviors,
    'src/data/zones.json': zones,
    'src/data/points.json': drawPoints,
    'src/data/map.json': map,
    'src/data/items.json': items,
    'src/data/shops.json': shops,
    'src/data/gifts.json': gifts,
    'src/data/story.json': {
      points,
      timeline: timeline.map(({ story }) => story),
      parties: PARTIES.map(({ rule, members }) => ({
        from: rule.from,
        members: members.split(' ').filter(Boolean),
      })),
      battles: scriptBattles(Object.values(behaviors)),
    },
    'src/i18n/names/en.json': names('en'),
    'src/i18n/names/es.json': names('es'),
  };
}

if (import.meta.main) {
  const inProject = (path: string) => join(import.meta.dirname, '../..', path);
  for (const [path, content] of Object.entries(siteFiles()))
    writeFileSync(inProject(path), `${JSON.stringify(content)}\n`);
  for (const [path, source] of Object.entries({
    ...siteModels(),
    ...siteCharacters(),
    ...sitePortraits(),
  })) {
    mkdirSync(dirname(inProject(path)), { recursive: true });
    copyFileSync(source, inProject(path));
  }
}
