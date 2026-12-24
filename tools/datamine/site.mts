// Make the enemy data, the 3D models, the portraits and the game names that the site uses, from the output of extract.mts.
// Usage: node site.mts
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DISC_STORY } from './access.mts';
import {
  appearances,
  encounterType,
  PARTIES,
  periodsOf,
} from './availability.mts';
import englishNames from './english-names.json' with { type: 'json' };
import monsters from './output/enemies.json' with { type: 'json' };
import spanishNames from './output/names.json' with { type: 'json' };
import storyNames from './story-names.json' with { type: 'json' };
import type { ItemEntry, Monster } from './tables.mts';
import { LEVELS, SPELL_KEYS } from './tables.mts';

interface TwoNames {
  en: string;
  es?: string;
}

const ENEMY_NAMES: Record<string, TwoNames> = englishNames.enemies;
const GF_NAMES: Record<string, TwoNames> = englishNames.guardianForces;
const ITEM_NAMES: Record<string, string> = englishNames.items;
const CARD_NAMES: Record<string, string> = englishNames.cards;
const MONSTERS = monsters as unknown as Record<string, Monster>;
const STORY_NAMES: Record<string, TwoNames> = storyNames;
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

export const MODEL_FOLDER = 'public/models/enemies';

/** Return the source file of each 3D model of the site. */
export function siteModels(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(ENEMY_NAMES)
      .filter(([id]) => existsSync(modelOf(id)))
      .map(([id, { en }]) => [`${MODEL_FOLDER}/${slug(en)}.glb`, modelOf(id)]),
  );
}

export const PORTRAIT_FOLDER = 'public/portraits';

/** Return the source file of the portrait of each member of the party. */
export function sitePortraits(): Record<string, string> {
  const members = new Set(
    PARTIES.flatMap((party) => party.members.split(' ')).filter(Boolean),
  );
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
  const items = new Set(
    all.flatMap(({ mug, drop }) => [...mug, ...drop].flat().map(([id]) => id)),
  );
  const cards = new Set(all.flatMap((enemy) => enemy.cards));
  const byId = (used: Set<number>, name: (id: number) => string) =>
    Object.fromEntries([...used].map((id) => [id, name(id)]));
  const points = storyPoints();
  const discStarts = DISC_STORY.map(({ first }) => first);
  const events = [
    ...new Set([
      ...Object.values(points).flat(),
      ...PARTIES.map(({ rule }) => rule.from),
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
    items: byId(items, (id) =>
      language === 'en' ? ITEM_NAMES[id] : spanishNames.items[id],
    ),
    cards: byId(cards, (id) =>
      language === 'en' ? CARD_NAMES[id] : spanishNames.cards[id],
    ),
    events: Object.fromEntries(
      events.map((story) => [story, STORY_NAMES[story][language]]),
    ),
  });
  return {
    'src/data/enemies.json': enemies,
    'src/data/story.json': {
      points,
      parties: PARTIES.map(({ rule, members }) => ({
        from: rule.from,
        members: members.split(' ').filter(Boolean),
      })),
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
    ...sitePortraits(),
  })) {
    mkdirSync(dirname(inProject(path)), { recursive: true });
    copyFileSync(source, inProject(path));
  }
}
