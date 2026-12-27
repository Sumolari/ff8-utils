// The abilities and the Guardian Forces, in the form that the site uses.

import { argumentsOf, type EnemyScript } from './enemy-scripts.mts';
import {
  GAME_NAMES,
  isTranslated,
  type NameLanguage,
  TRANSLATIONS,
} from './game-names.mts';
import type { LearnedAbility } from './guardian-forces.mts';
import type { Text } from './item-sources.mts';
import abilityTable from './output/abilities.json' with { type: 'json' };
import monsters from './output/enemies.json' with { type: 'json' };
import enemyScripts from './output/enemy-scripts.json' with { type: 'json' };
import data from './output/guardian-forces.json' with { type: 'json' };
import itemTable from './output/items.json' with { type: 'json' };
import spanishNames from './output/names/es.json' with { type: 'json' };
import { LEVELS, type Monster } from './tables.mts';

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
  how?: Text;
}

const CLASSROOM = 66;
const FRONT_GATE = 65;
/** How to get the Guardian Forces that no enemy has in its draw list. A test compares it with the scripts. */
export const ORIGINS: Partial<Record<GfId, Origin>> = {
  quezacotl: {
    fields: [159, 235],
    zones: [CLASSROOM, FRONT_GATE],
    how: {
      en: 'Use the computer at your desk in the classroom. If you do not, Quistis gives it to you at the front gate.',
      es: 'Usa el ordenador de tu pupitre, en el aula. Si no lo haces, Quistis te la da en el portal.',
    },
  },
  ifrit: { fields: [130], battle: [61] },
  brothers: {
    fields: [791],
    battle: [63, 62],
    how: {
      en: 'Defeat the two brothers together.',
      es: 'Derrota juntos a los dos hermanos.',
    },
  },
  diablos: {
    battle: [66],
    item: 168,
    how: {
      en: 'The lamp starts the battle when you use it from the menu.',
      es: 'La lámpara empieza el combate cuando la usas desde el menú.',
    },
  },
  cerberus: {
    fields: [685],
    battle: [65],
    how: {
      en: 'Speak to it in the hall. The battle is optional.',
      es: 'Habla con él en el vestíbulo. El combate es opcional.',
    },
  },
  bahamut: { fields: [846], battle: [67] },
  cactuar: { battle: [84] },
  tonberry: {
    battle: [83],
    how: {
      en: 'It comes after you defeat many Tonberries.',
      es: 'Aparece después de derrotar a muchos tomberis.',
    },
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

const HOW: Partial<Record<GfId, Text>> = {
  ...Object.fromEntries(
    Object.entries(ORIGINS).flatMap(([id, { how }]) =>
      how ? [[id, how]] : [],
    ),
  ),
  doomtrain: {
    en: 'Use the ring from the menu when you have all the other objects.',
    es: 'Usa el anillo desde el menú cuando tengas todos los demás objetos.',
  },
};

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
    guardianForceHow: isTranslated(language)
      ? TRANSLATIONS[language].guardianForceHow
      : Object.fromEntries(
          Object.entries(HOW).map(([id, text]) => [id, text[language]]),
        ),
  };
}
