// The characters of a team: their Guardian Forces, spells, junctions and stats.
import characterStatsJson from '@/data/character-stats.json';
import type { SpellName } from '@/models/spell';
import {
  ALL_BASE_STATS,
  BaseStat,
  ElementalStat,
  type Stat,
  StatusStat,
} from '@/models/stat';
import { ofEdition } from './edition';
import {
  type Ability,
  abilityOf,
  type GfName,
  GUARDIAN_FORCES,
  gfOf,
  isAbility,
  isGf,
} from './guardian-forces';
import { type Junctions, parseJunctions, place, release } from './junctions';
import {
  ALL_SLOTS,
  ELEMENT_DEFENSE_SLOTS,
  type Slot,
  STATUS_DEFENSE_SLOTS,
  statOfSlot,
} from './slots';
import { type Effect, effectsOf, isSpell, powerOf } from './spells';
import { ALL_CHARACTERS, type Character } from './story';

const data = ofEdition('character-stats', characterStatsJson);

export const MOST_COPIES = 100;
/** The number of different spells that a character can have. */
export const MOST_SPELLS = 32;

export interface Loadout {
  gfs: GfName[];
  /** The number of copies of each spell. */
  stock: Partial<Record<SpellName, number>>;
  junctions: Junctions;
  /** The commands of the battle in their slots, and the passive abilities. `NO_ABILITY` is an empty slot. */
  commands: number[];
  equipped: number[];
  /** The place of the weapon in the data. Without it, the character has the first one. */
  weapon?: number;
}
export type Loadouts = Partial<Record<Character, Loadout>>;
/** The abilities of the Guardian Forces that the user changed. */
export type GfAbilities = Partial<Record<GfName, number[]>>;

export type AbilityGroup = 'commands' | 'equipped';
export const NO_ABILITY = 0;
/** The number of slots that a character can have. The command "Attack" does not use one of them. */
export const MOST_ABILITIES: Record<AbilityGroup, number> = {
  commands: 3,
  equipped: 4,
};

export const EMPTY_LOADOUT: Loadout = {
  gfs: [],
  stock: {},
  junctions: {},
  commands: [],
  equipped: [],
};

export const isLoadoutEmpty = ({
  commands,
  equipped,
  gfs,
  stock,
  weapon,
}: Loadout) =>
  !gfs.length &&
  ![...commands, ...equipped].some((id) => id !== NO_ABILITY) &&
  !Object.keys(stock).length &&
  weapon === undefined;

// The abilities that open slots. The next ones after the first are the other stats, in the same order.
const FIRST_STAT_JUNCTION = 1;
const ELEMENT_ATTACK = 10;
const STATUS_ATTACK = 11;
/** The number of slots that each ability opens. The largest one counts, and not the sum. */
const ELEMENT_DEFENSE = new Map([
  [12, 1],
  [14, 2],
  [15, 4],
]);
const STATUS_DEFENSE = new Map([
  [13, 1],
  [16, 2],
  [17, 4],
]);
/** The number of passive abilities that a character can use. */
const EQUIP_LIMITS = new Map([
  [18, 3],
  [19, 4],
]);
const FIRST_EQUIP_LIMIT = 2;

const highest = (abilities: Iterable<number>, values: Map<number, number>) =>
  Math.max(0, ...[...abilities].map((id) => values.get(id) ?? 0));

/** The slots to which a character with these abilities can junction a spell. */
export const slotsWith = (abilities: Iterable<number>): Slot[] => {
  const known = new Set(abilities);
  const open = new Set<string>([
    ...ALL_BASE_STATS.filter((_, i) => known.has(FIRST_STAT_JUNCTION + i)),
    ...(known.has(ELEMENT_ATTACK) ? [ElementalStat.atk] : []),
    ...(known.has(STATUS_ATTACK) ? [StatusStat.atk] : []),
    ...ELEMENT_DEFENSE_SLOTS.slice(0, highest(known, ELEMENT_DEFENSE)),
    ...STATUS_DEFENSE_SLOTS.slice(0, highest(known, STATUS_DEFENSE)),
  ]);
  return ALL_SLOTS.filter((slot) => open.has(slot));
};

export type SlotGain = 'new' | 'shared';
/** The slots that a Guardian Force opens. The other ones of the character can also open some of them. */
export const slotGains = (
  gf: GfName,
  own: GfName[],
  changed: GfAbilities,
): Partial<Record<Slot, SlotGain>> => {
  const others = slotsWith(
    own
      .filter((other) => other !== gf)
      .flatMap((other) => abilitiesOf(other, changed)),
  );
  return Object.fromEntries(
    slotsWith(abilitiesOf(gf, changed)).map((slot) => [
      slot,
      others.includes(slot) ? 'shared' : 'new',
    ]),
  );
};

export const equipLimit = (abilities: Iterable<number>) =>
  highest(abilities, EQUIP_LIMITS) || FIRST_EQUIP_LIMIT;

export const firstAbilities = (name: GfName) =>
  gfOf(name)
    .abilities.filter(({ isKnown }) => isKnown)
    .map(({ ability }) => ability);
export const allAbilities = (name: GfName) =>
  gfOf(name).abilities.map(({ ability }) => ability);
export const abilitiesOf = (name: GfName, changed: GfAbilities) =>
  changed[name] ?? firstAbilities(name);

/** The passive abilities that a character has to equip before they work. */
export const isEquippable = ({ kind }: Ability) =>
  kind === 'stat' || kind === 'character' || kind === 'party';
/** The slots in which an ability can be. The other abilities work without a slot. */
export const groupOfAbility = (ability: Ability): AbilityGroup | null => {
  if (ability.kind === 'command') return 'commands';
  return isEquippable(ability) ? 'equipped' : null;
};

export interface AbilitySlots {
  /** The abilities that the Guardian Forces of the character learned. */
  available: number[];
  /** The ability in each open slot, or `NO_ABILITY`. */
  ids: number[];
}

export interface Kit {
  slots: Slot[];
  /** The junctions that work with the Guardian Forces of the character. */
  junctions: Junctions;
  commands: AbilitySlots;
  equipped: AbilitySlots;
}
export const kitOf = (loadout: Loadout, changed: GfAbilities): Kit => {
  const abilities = new Set(
    loadout.gfs.flatMap((name) => abilitiesOf(name, changed)),
  );
  const slots = slotsWith(abilities);
  const slotsOf = (group: AbilityGroup, count: number): AbilitySlots => {
    const available = [...abilities]
      .filter((id) => groupOfAbility(abilityOf(id)) === group)
      .sort((a, b) => a - b);
    const ids = Array.from({ length: count }, (_, position) => {
      const id = loadout[group][position];
      return available.includes(id) ? id : NO_ABILITY;
    });
    return { available, ids };
  };
  return {
    slots,
    junctions: Object.fromEntries(
      slots.flatMap((slot) => {
        const spell = loadout.junctions[slot];
        return spell ? [[slot, spell]] : [];
      }),
    ),
    commands: slotsOf('commands', MOST_ABILITIES.commands),
    equipped: slotsOf('equipped', equipLimit(abilities)),
  };
};

/** An ability can be in one slot only, so it changes places with the one of its new slot. */
export const withAbility = (
  ids: readonly number[],
  id: number,
  position: number,
) => {
  const next = [...ids];
  const previous = ids.indexOf(id);
  if (previous >= 0) next[previous] = ids[position];
  next[position] = id;
  return next;
};

interface Weapon {
  /** The place in the data, and in the names of the weapons. */
  index: number;
  owner: Character;
  str: number;
  hit: number;
}
const WEAPONS = data.weapons.map(
  (weapon, index) => ({ ...weapon, index }) as Weapon,
);
export const weaponsOf = (name: Character) =>
  WEAPONS.filter(({ owner }) => owner === name);
export const weaponOf = (name: Character, index?: number) => {
  const own = weaponsOf(name);
  return own.find((weapon) => weapon.index === index) ?? own[0];
};

const { min, trunc } = Math;
const HIGHEST_HP = 9999;
const HIGHEST_STAT = 255;

type CurveStat = Exclude<BaseStat, BaseStat.hp | BaseStat.eva | BaseStat.hit>;
type Curves = Record<BaseStat.hp | CurveStat, number[]>;
const CURVES = data.characters as Record<Character, Curves>;

/** The stats of the character without weapon, from the code of the disc (see the README of the tool). */
const fromLevel = (name: Character, stat: CurveStat, level: number) => {
  const [a, b, c, d] = CURVES[name][stat];
  if (stat === BaseStat.spd || stat === BaseStat.luck)
    return trunc(level / b) + level * a + c - trunc(level / d);
  const square = trunc(trunc((level * level) / d) / 2);
  return trunc((trunc((level * a) / 10) + trunc(level / b) + c - square) / 4);
};
const hpFromLevel = (name: Character, level: number) => {
  const [a, b, c] = CURVES[name].hp;
  return level * a - trunc((10 * level * level) / b) + c;
};

/** The game adds these values, and not the ones of its menu. */
const EVASION = data.evasion as Record<SpellName, number>;
const junctionValueOf = (spell: SpellName, stat: BaseStat) =>
  stat === BaseStat.eva ? EVASION[spell] : powerOf(spell, stat);

/** The menu shows the evasion as a percentage. */
export const shownStat = (stat: BaseStat, value: number) =>
  stat === BaseStat.eva ? trunc((value * 100) / HIGHEST_STAT) : value;

export const withCopies = (value: number, copies: number) =>
  trunc((value * copies) / MOST_COPIES);

export type Stats = Record<BaseStat, number>;
export interface StatInput {
  level: number;
  weapon?: number;
  stock: Loadout['stock'];
  junctions: Junctions;
  equipped: readonly number[];
}

/** The base stats that the game calculates, without the bonus of the level ups. */
export const statsOf = (
  name: Character,
  { level, weapon, stock, junctions, equipped }: StatInput,
): Stats => {
  const { hit, str } = weaponOf(name, weapon);
  const junctioned = (stat: BaseStat) => {
    const spell = junctions[stat];
    return spell
      ? withCopies(junctionValueOf(spell, stat), stock[spell] ?? 0)
      : 0;
  };
  const boosted = (stat: BaseStat, value: number) => {
    const boost = equipped
      .filter((id) => id !== NO_ABILITY)
      .map((id) => abilityOf(id).boost)
      .reduce(
        (sum, own) => sum + (own?.stat === stat ? own.percentage : 0),
        100,
      );
    return trunc((value * boost) / 100);
  };
  const total = (stat: BaseStat, value: number) =>
    min(
      HIGHEST_STAT,
      boosted(stat, min(HIGHEST_STAT, value + junctioned(stat))),
    );
  const curve = (stat: CurveStat, extra = 0) =>
    total(stat, fromLevel(name, stat, level) + extra);
  const spd = curve(BaseStat.spd);
  return {
    hp: min(
      HIGHEST_HP,
      boosted(BaseStat.hp, hpFromLevel(name, level) + junctioned(BaseStat.hp)),
    ),
    str: curve(BaseStat.str, str),
    vit: curve(BaseStat.vit),
    mag: curve(BaseStat.mag),
    spr: curve(BaseStat.spr),
    spd,
    eva: total(BaseStat.eva, trunc(spd / 4)),
    hit: total(BaseStat.hit, hit),
    luck: curve(BaseStat.luck),
  };
};

/** The highest percentages of the game. An elemental defense above 100% absorbs the damage. */
const EFFECT_LIMITS: Partial<Record<Stat, number>> = {
  [ElementalStat.def]: 200,
  [StatusStat.def]: 100,
};

/** The sum of the percentages of each element or status in the slots of a stat. */
export const effectsWith = (
  junctions: Junctions,
  stock: Loadout['stock'],
  stat: Stat,
): [Effect, number][] => {
  const totals = new Map<Effect, number>();
  for (const slot of ALL_SLOTS) {
    const spell = junctions[slot];
    if (!spell || statOfSlot(slot) !== stat) continue;
    for (const [effect, value] of Object.entries(effectsOf(spell, stat)))
      totals.set(
        effect as Effect,
        (totals.get(effect as Effect) ?? 0) +
          withCopies(value, stock[spell] ?? 0),
      );
  }
  return [...totals].map(([effect, value]) => [
    effect,
    min(EFFECT_LIMITS[stat] ?? Number.POSITIVE_INFINITY, value),
  ]);
};

export const canStock = ({ stock }: Loadout, spell: SpellName) =>
  spell in stock || Object.keys(stock).length < MOST_SPELLS;

/** A spell without copies leaves its slot. */
export const withStock = (
  loadout: Loadout,
  spell: SpellName,
  copies: number,
): Loadout => {
  if (copies > 0)
    return canStock(loadout, spell)
      ? { ...loadout, stock: { ...loadout.stock, [spell]: copies } }
      : loadout;
  const { [spell]: _, ...stock } = loadout.stock;
  return {
    ...loadout,
    stock,
    junctions: place(loadout.junctions, spell, 'out'),
  };
};

/** A spell that the character does not have comes with all its copies. */
export const withJunction = (
  loadout: Loadout,
  spell: SpellName,
  slot: Slot,
  from: Slot | null = null,
): Loadout => {
  if (!canStock(loadout, spell)) return loadout;
  const junctions = place(loadout.junctions, spell, slot, from);
  if (junctions[slot] !== spell) return loadout;
  const next = loadout.stock[spell]
    ? loadout
    : withStock(loadout, spell, MOST_COPIES);
  return { ...next, junctions };
};

export const withoutJunction = (loadout: Loadout, slot: Slot): Loadout => ({
  ...loadout,
  junctions: release(loadout.junctions, slot),
});

const objectOf = (value: unknown) => Object(value) as Record<string, unknown>;
const listOf = <T>(value: unknown, isValid: (entry: unknown) => entry is T) =>
  Array.isArray(value) ? [...new Set(value.filter(isValid))] : [];
const isGfName = (value: unknown): value is GfName =>
  typeof value === 'string' && isGf(value);
const isAbilityId = (value: unknown): value is number =>
  typeof value === 'number' && isAbility(value);
const parseSlots = (value: unknown, group: AbilityGroup) => {
  if (!Array.isArray(value)) return [];
  const ids = value
    .slice(0, MOST_ABILITIES[group])
    .map((id, position) =>
      isAbilityId(id) &&
      groupOfAbility(abilityOf(id)) === group &&
      value.indexOf(id) === position
        ? id
        : NO_ABILITY,
    );
  return ids.slice(0, ids.findLastIndex((id) => id !== NO_ABILITY) + 1);
};
const isCopies = (value: unknown): value is number =>
  Number.isInteger(value) &&
  (value as number) >= 1 &&
  (value as number) <= MOST_COPIES;

export const parseGfs = (value: unknown) => listOf(value, isGfName);

/** Keeps only the correct parts of saved loadouts: the data can be old or edited. */
export const parseLoadouts = (value: unknown): Loadouts => {
  const saved = objectOf(value);
  const used = new Set<GfName>();
  return Object.fromEntries(
    ALL_CHARACTERS.filter((name) => saved[name]).map((name) => {
      const own = objectOf(saved[name]);
      const gfs = parseGfs(own.gfs).filter((gf) => !used.has(gf));
      for (const gf of gfs) used.add(gf);
      const stock = Object.fromEntries(
        Object.entries(objectOf(own.stock))
          .filter(([spell, copies]) => isSpell(spell) && isCopies(copies))
          .slice(0, MOST_SPELLS),
      ) as Loadout['stock'];
      const junctions = Object.fromEntries(
        Object.entries(parseJunctions(own.junctions)).filter(
          ([, spell]) => spell && spell in stock,
        ),
      );
      const weapon = weaponsOf(name).find(({ index }) => index === own.weapon);
      const loadout: Loadout = {
        gfs,
        stock,
        junctions,
        commands: parseSlots(own.commands, 'commands'),
        equipped: parseSlots(own.equipped, 'equipped'),
        ...(weapon && { weapon: weapon.index }),
      };
      return [name, loadout];
    }),
  );
};

export const parseGfAbilities = (value: unknown): GfAbilities => {
  const saved = objectOf(value);
  return Object.fromEntries(
    GUARDIAN_FORCES.filter(({ id }) => Array.isArray(saved[id])).map(
      ({ id }) => [id, listOf(saved[id], isAbilityId)],
    ),
  );
};

/** The part of a stat that a spell gives, or its average percentage for the elements and the statuses. */
export const slotValue = (spell: SpellName, slot: Slot, copies: number) => {
  const stat = statOfSlot(slot);
  const isBase = (ALL_BASE_STATS as Stat[]).includes(stat);
  return withCopies(
    isBase ? junctionValueOf(spell, stat as BaseStat) : powerOf(spell, stat),
    copies,
  );
};
