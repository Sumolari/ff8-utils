// The abilities and the Guardian Forces, in the form that the site uses.

import { ofEdition } from './editions.mts';
import { argumentsOf, type EnemyScript } from './enemy-scripts.mts';
import { GAME_NAMES, type NameLanguage, SITE_TEXTS } from './game-names.mts';
import type { LearnedAbility } from './guardian-forces.mts';
import abilityTableJson from './output/abilities.json' with { type: 'json' };
import monstersJson from './output/enemies.json' with { type: 'json' };
import enemyScriptsJson from './output/enemy-scripts.json' with {
  type: 'json',
};
import dataJson from './output/guardian-forces.json' with { type: 'json' };
import itemTableJson from './output/items.json' with { type: 'json' };
import spanishNames from './output/names/es.json' with { type: 'json' };
import { LEVELS, type Monster } from './tables.mts';

const abilityTable = ofEdition('abilities', abilityTableJson);
const monsters = ofEdition('enemies', monstersJson);
const enemyScripts = ofEdition('enemy-scripts', enemyScriptsJson);
const data = ofEdition('guardian-forces', dataJson);
const itemTable = ofEdition('items', itemTableJson);

export const GF_IDS = [
  'quezacotl',
  'shiva',
  'ifrit',
  'siren',
  'brothers',
  'diablos',
  'carbuncle',
  'leviathan',
  'pandemona',
  'cerberus',
  'alexander',
  'doomtrain',
  'bahamut',
  'cactuar',
  'tonberry',
  'eden',
] as const;
export type GfId = (typeof GF_IDS)[number];

/** The abilities that change things into other things. The rest of the abilities of the menu are for shops. */
const FIRST_REFINEMENT = 97;
/** The kernel has two abilities without a name. */
const isUsed = (id: number) => Boolean(spanishNames.abilities[id].trim());

/**
 * The numbers of the instruction that opens the screen of the names. Their order is not the one of the kernel, and
 * the battle before each instruction proves them. The other numbers of the scripts are for characters and pets.
 */
const NAMES: Record<number, GfId> = {
  3: 'quezacotl',
  4: 'shiva',
  5: 'ifrit',
  7: 'brothers',
  12: 'cerberus',
  14: 'bahamut',
};
/** The number of the first Guardian Force in the draw lists of the enemies. */
const FIRST_DRAW = 64;

interface Origin {
  /** The fields with the script that gives it. */
  fields?: number[];
  /** The enemies to defeat before a field gives it. */
  battle?: number[];
  /** The zones in which a person or a computer gives it. */
  zones?: number[];
  /** The item that starts the battle. */
  item?: number;
}

const CLASSROOM = 66;
const FRONT_GATE = 65;
/** How to get the Guardian Forces that no enemy has in its draw list. A test compares it with the scripts. */
export const ORIGINS: Partial<Record<GfId, Origin>> = {
  quezacotl: {
    fields: [159, 235],
    zones: [CLASSROOM, FRONT_GATE],
  },
  ifrit: { fields: [130], battle: [61] },
  brothers: {
    fields: [791],
    battle: [63, 62],
  },
  diablos: {
    battle: [66],
    item: 168,
  },
  cerberus: {
    fields: [685],
    battle: [65],
  },
  bahamut: { fields: [846], battle: [67] },
  cactuar: { battle: [84] },
  tonberry: {
    battle: [83],
  },
};
ORIGINS.shiva = ORIGINS.quezacotl;

/** The Guardian Forces whose model is the one of an enemy. */
const ENEMY_MODELS: Partial<Record<GfId, number[]>> = {
  ifrit: [61],
  brothers: [63, 62],
  diablos: [66],
  cerberus: [65],
  bahamut: [67],
};

/** The Guardian Force that the scripts of a field or of an enemy give. */
export const givenIn = (field: number) =>
  data.names
    .filter((entry) => entry.field === field)
    .flatMap(({ name }) => NAMES[name ?? -1] ?? []);
export const givenBy = (enemy: number) =>
  argumentsOf(
    (enemyScripts as unknown as Record<string, EnemyScript>)[enemy],
    'giveGf',
  ).flatMap(([number]) => GF_IDS[number] ?? []);

const drawnFrom = (gf: number) =>
  Object.entries(monsters as unknown as Record<string, Monster>)
    .filter(([, { draw }]) =>
      LEVELS.some((level) => draw[level].includes(FIRST_DRAW + gf)),
    )
    .map(([id]) => Number(id));

const onlyChanges = (entries: [string, number][]) =>
  Object.fromEntries(entries.filter(([, change]) => change !== 0));

export function siteGuardianForces(
  enemyName: (id: number) => string | undefined,
) {
  const enemiesOf = (ids: number[]) => ids.flatMap((id) => enemyName(id) ?? []);
  return {
    abilities: abilityTable.flatMap(({ kind, ...entry }, id) =>
      isUsed(id)
        ? [{ id, kind: id >= FIRST_REFINEMENT ? 'refine' : kind, ...entry }]
        : [],
    ),
    teachers: itemTable.flatMap((entry, item) =>
      'teaches' in entry ? [{ item, ability: entry.teaches }] : [],
    ),
    guardianForces: data.guardianForces.map((entry, index) => {
      const id = GF_IDS[index];
      const origin = ORIGINS[id];
      const draw = enemiesOf(drawnFrom(index));
      const models = ENEMY_MODELS[id];
      return {
        id,
        ...('element' in entry && { element: entry.element }),
        models: models
          ? enemiesOf(models).map((name) => `enemies/${name}`)
          : [`guardian-forces/${id}`],
        abilities: entry.abilities as LearnedAbility[],
        ...(origin?.zones && { zones: origin.zones }),
        ...(origin?.battle && { battle: enemiesOf(origin.battle) }),
        ...(draw.length > 0 && { draw }),
        ...(origin?.item && { item: origin.item }),
        ...(id === 'doomtrain' && data.doomtrain),
        affinity: {
          start: Object.fromEntries(
            Object.entries(data.characters).map(([name, values]) => [
              name,
              values[index],
            ]),
          ),
          calls: Object.fromEntries(
            data.guardianForces.map(({ calls }, other) => [
              GF_IDS[other],
              calls[index],
            ]),
          ),
          spells: onlyChanges(
            Object.entries(data.spells).map(([name, values]) => [
              name,
              values[index],
            ]),
          ),
          items: itemTable.flatMap((item, number) =>
            'affinity' in item &&
            item.affinity &&
            [null, index].includes(item.affinity.guardianForce)
              ? [{ item: number, change: item.affinity.change }]
              : [],
          ),
        },
      };
    }),
  };
}

export function guardianForceNames(language: NameLanguage) {
  const names = GAME_NAMES[language];
  const byGf = (texts: string[]) =>
    Object.fromEntries(GF_IDS.map((id, index) => [id, texts[index]]));
  return {
    abilities: names.abilities,
    abilityDescriptions: names.abilityDescriptions,
    guardianForces: byGf(names.guardianForces),
    guardianForceAttacks: byGf(names.guardianForceAttacks),
    guardianForceDescriptions: byGf(names.guardianForceDescriptions),
    guardianForceHow: SITE_TEXTS[language].guardianForceHow,
  };
}
