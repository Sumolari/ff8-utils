import guardianForcesJson from '@/data/guardian-forces.json';
import type { Element } from '@/models/element';
import type { SpellName } from '@/models/spell';
import { ofEdition } from './edition';
import type { EnemyName } from './enemies';
import type { Character } from './story';

const data = ofEdition('guardian-forces', guardianForcesJson);

export type GfName = keyof typeof import('@/i18n/names/en.json').guardianForces;

/** The order of the groups in the list. */
export const ABILITY_KINDS = [
  'junction',
  'command',
  'stat',
  'character',
  'party',
  'gf',
  'menu',
  'refine',
] as const;
export type AbilityKind = (typeof ABILITY_KINDS)[number];

export interface Ability {
  id: number;
  kind: AbilityKind;
  /** The ability points that a Guardian Force needs to learn it. */
  points: number;
  /** The percentage that a stat gets. */
  boost?: { stat: string; percentage: number };
}

export interface LearnedAbility {
  ability: number;
  /** The level that the Guardian Force needs. */
  level?: number;
  /** The ability that the Guardian Force must learn first. */
  after?: number;
  /** The Guardian Force has it from the start. */
  isKnown?: boolean;
}

export interface GuardianForce {
  id: GfName;
  element?: Element;
  /** The files of its 3D models. */
  models: string[];
  abilities: LearnedAbility[];
  /** The zones in which the player gets it without a battle. */
  zones?: number[];
  /** The enemies to defeat. */
  battle?: EnemyName[];
  /** The enemies that have it in their draw list. */
  draw?: EnemyName[];
  /** The item that calls it, and the other items that the party must have. */
  item?: number;
  needs?: { item: number; amount: number }[];
  /** The changes are in the units of the menu, from 0 to 1000. */
  affinity: {
    start: Record<Character, number>;
    calls: Record<GfName, number>;
    spells: Partial<Record<SpellName, number>>;
    items: { item: number; change: number }[];
  };
}

export const ABILITIES = data.abilities as Ability[];
export const GUARDIAN_FORCES =
  data.guardianForces as unknown as GuardianForce[];
export const TEACHERS = data.teachers as { item: number; ability: number }[];

const BY_ID = new Map(ABILITIES.map((ability) => [ability.id, ability]));
export const isAbility = (id: number) => BY_ID.has(id);
export const abilityOf = (id: number) => BY_ID.get(id) as Ability;

const BY_NAME = new Map(GUARDIAN_FORCES.map((gf) => [gf.id as string, gf]));
export const isGf = (name: string): name is GfName => BY_NAME.has(name);
export const gfOf = (name: GfName) => BY_NAME.get(name) as GuardianForce;

/** Rare items in the shops. */
export const FAMILIAR = 94;
/** The hidden draw points and save points. */
export const MOVE_FIND = 79;

/** The Guardian Forces that learn an ability without an item. */
export const learnersOf = (ability: number) =>
  GUARDIAN_FORCES.flatMap((gf) => {
    const entry = gf.abilities.find((other) => other.ability === ability);
    return entry ? [{ gf, entry }] : [];
  });
export const teachersOf = (ability: number) =>
  TEACHERS.filter((entry) => entry.ability === ability).map(({ item }) => item);
export const taughtBy = (item: number) =>
  TEACHERS.find((entry) => entry.item === item)?.ability;

/** The Guardian Forces whose affinity an item improves. */
export const gfsWithItem = (item: number) =>
  GUARDIAN_FORCES.flatMap((gf) =>
    gf.affinity.items
      .filter((entry) => entry.item === item)
      .map(({ change }) => ({ gf, change })),
  );

export const GF_SOURCES = ['gift', 'enemy', 'draw', 'special'] as const;
export type GfSource = (typeof GF_SOURCES)[number];
export const sourcesOfGf = ({ zones, battle, draw, item }: GuardianForce) => {
  const has: Record<GfSource, boolean> = {
    gift: Boolean(zones),
    enemy: Boolean(battle),
    draw: Boolean(draw),
    special: Boolean(item),
  };
  return GF_SOURCES.filter((source) => has[source]);
};

export const abilitiesByKind = (abilities: Ability[]) =>
  ABILITY_KINDS.flatMap((kind) => {
    const entries = abilities.filter((ability) => ability.kind === kind);
    return entries.length ? [{ kind, entries }] : [];
  });
