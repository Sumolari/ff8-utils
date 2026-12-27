// A build of a team, as a file and as a short text for a link.
import type { SpellName } from '@/models/spell';
import { type GfName, GUARDIAN_FORCES } from './guardian-forces';
import { isLevel } from './levels';
import { ALL_SLOTS } from './slots';
import { ALL_SPELLS } from './spells';
import {
  ALL_CHARACTERS,
  type Character,
  isEvent,
  isStoryPoint,
  LAST_POINT,
} from './story';
import {
  type GfAbilities,
  type Loadout,
  type Loadouts,
  MOST_ABILITIES,
  NO_ABILITY,
  parseGfAbilities,
  parseGfs,
  parseLoadouts,
} from './team';

export interface Build {
  story: number;
  /** The event that selects one of the parties of the story point. */
  party: number | null;
  levels: Partial<Record<Character, number>>;
  fighters: Character[];
  members: Loadouts;
  abilities: GfAbilities;
  /** The Guardian Forces that the player does not have. */
  missing: GfName[];
}

const VERSION = 1;
const APP = 'ff8-utils';
const KIND = 'team';

/** Keeps only the correct parts. The files can be old or edited. */
export const parseBuild = (value: unknown): Build => {
  const saved = Object(value);
  const levels = Object(saved.levels);
  return {
    story: isStoryPoint(saved.story) ? saved.story : LAST_POINT,
    party: isEvent(saved.party) ? saved.party : null,
    levels: Object.fromEntries(
      ALL_CHARACTERS.filter((name) => isLevel(levels[name])).map((name) => [
        name,
        levels[name],
      ]),
    ),
    fighters: Array.isArray(saved.fighters)
      ? ALL_CHARACTERS.filter((name) => saved.fighters.includes(name))
      : [],
    members: parseLoadouts(saved.members),
    abilities: parseGfAbilities(saved.abilities),
    missing: parseGfs(saved.missing),
  };
};

export const fileOfBuild = (build: Build) =>
  `${JSON.stringify({ app: APP, kind: KIND, version: VERSION, ...build }, null, 2)}\n`;

export const buildOfFile = (text: string): Build | null => {
  try {
    const saved = Object(JSON.parse(text));
    const isKnown =
      saved.app === APP && saved.kind === KIND && saved.version === VERSION;
    return isKnown ? parseBuild(saved) : null;
  } catch {
    return null;
  }
};

const NONE = 255;
const NO_PARTY = 0xffff;
const GF_NAMES = GUARDIAN_FORCES.map(({ id }) => id);
const ABILITY_BYTES = 16;
enum Has {
  loadout = 1,
  level = 2,
  fights = 4,
}

const bytesOfNumber = (value: number) => [value & 255, value >> 8];
const bytesOfGfs = (gfs: readonly GfName[]) =>
  bytesOfNumber(
    gfs.reduce((mask, gf) => mask | (1 << GF_NAMES.indexOf(gf)), 0),
  );
const bytesOfAbilities = (abilities: number[]) => {
  const bytes = Array.from({ length: ABILITY_BYTES }, () => 0);
  for (const id of abilities) bytes[id >> 3] |= 1 << (id & 7);
  return bytes;
};
const bytesOfPairs = (pairs: number[][]) => [pairs.length, ...pairs.flat()];
const spellIndex = (spell: string) => ALL_SPELLS.indexOf(spell as SpellName);

/** The commands come after all the slots of the passive abilities. */
const abilitySlots = ({ commands, equipped }: Loadout) =>
  commands.length
    ? [
        ...Array.from(
          { length: MOST_ABILITIES.equipped },
          (_, position) => equipped[position] ?? NO_ABILITY,
        ),
        ...commands,
      ]
    : equipped;

const bytesOfLoadout = (loadout: Loadout) => [
  ...bytesOfGfs(loadout.gfs),
  loadout.weapon ?? NONE,
  abilitySlots(loadout).length,
  ...abilitySlots(loadout),
  ...bytesOfPairs(
    Object.entries(loadout.stock).map(([spell, copies]) => [
      spellIndex(spell),
      copies,
    ]),
  ),
  ...bytesOfPairs(
    ALL_SLOTS.flatMap((slot, index) => {
      const spell = loadout.junctions[slot];
      return spell ? [[index, spellIndex(spell)]] : [];
    }),
  ),
];

/** The text has only characters that an address can contain. */
export const codeOfBuild = (build: Build) => {
  const { abilities, fighters, levels, members, missing, party, story } = build;
  const changed = GF_NAMES.filter((name) => abilities[name]);
  const bytes = [
    VERSION,
    ...bytesOfNumber(story),
    ...bytesOfNumber(party ?? NO_PARTY),
    ...ALL_CHARACTERS.flatMap((name) => {
      const level = levels[name];
      const loadout = members[name];
      const has =
        (loadout ? Has.loadout : 0) |
        (level ? Has.level : 0) |
        (fighters.includes(name) ? Has.fights : 0);
      return [
        has,
        ...(level ? [level] : []),
        ...(loadout ? bytesOfLoadout(loadout) : []),
      ];
    }),
    ...bytesOfGfs(missing),
    ...bytesOfGfs(changed),
    ...changed.flatMap((name) => bytesOfAbilities(abilities[name] ?? [])),
  ];
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
};

const readerOf = (code: string) => {
  const text = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
  let position = 0;
  const byte = () => {
    if (position >= text.length) throw new Error('The code is not complete.');
    return text.charCodeAt(position++);
  };
  const number = () => byte() + byte() * 256;
  const list = <T>(count: number, read: () => T) =>
    Array.from({ length: count }, read);
  const gfs = () => {
    const mask = number();
    return GF_NAMES.filter((_, i) => (mask >> i) & 1);
  };
  return { byte, number, list, gfs };
};

export const buildOfCode = (code: string): Build | null => {
  try {
    const { byte, gfs, list, number } = readerOf(code);
    if (byte() !== VERSION) return null;
    const story = number();
    const party = number();
    const levels: Record<string, number> = {};
    const fighters: string[] = [];
    const members: Record<string, object> = {};
    for (const name of ALL_CHARACTERS) {
      const has = byte();
      if (has & Has.level) levels[name] = byte();
      if (has & Has.fights) fighters.push(name);
      if (!(has & Has.loadout)) continue;
      const own = gfs();
      const weapon = byte();
      const slots = list(byte(), byte);
      const stock = list(byte(), () => [ALL_SPELLS[byte()], byte()]);
      const junctions = list(byte(), () => [
        ALL_SLOTS[byte()],
        ALL_SPELLS[byte()],
      ]);
      members[name] = {
        gfs: own,
        weapon,
        equipped: slots.slice(0, MOST_ABILITIES.equipped),
        commands: slots.slice(MOST_ABILITIES.equipped),
        stock: Object.fromEntries(stock),
        junctions: Object.fromEntries(junctions),
      };
    }
    const missing = gfs();
    const abilities = Object.fromEntries(
      gfs().map((name) => [
        name,
        list(ABILITY_BYTES, byte).flatMap((bits, index) =>
          Array.from({ length: 8 }, (_, bit) => index * 8 + bit).filter(
            (_, bit) => (bits >> bit) & 1,
          ),
        ),
      ]),
    );
    return parseBuild({
      story,
      party: party === NO_PARTY ? null : party,
      levels,
      fighters,
      members,
      abilities,
      missing,
    });
  } catch {
    // The user can cut or change a link.
    return null;
  }
};
