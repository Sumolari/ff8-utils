import { describe, expect, it } from 'vitest';
import type { SpellName } from '@/models/spell';
import { ElementalStat, StatusStat } from '@/models/stat';
import discStats from '@/test/disc-stats.json';
import {
  type Build,
  buildOfCode,
  buildOfFile,
  codeOfBuild,
  fileOfBuild,
} from './build-code';
import { distribute } from './gf-distribution';
import { type GfName, GUARDIAN_FORCES } from './guardian-forces';
import type { Slot } from './slots';
import type { Character } from './story';
import {
  abilitiesOf,
  allAbilities,
  EMPTY_LOADOUT,
  effectsWith,
  type GfAbilities,
  kitOf,
  type Loadout,
  parseLoadouts,
  slotsWith,
  statsOf,
  withAbility,
  withJunction,
  withoutJunction,
  withStock,
} from './team';

const words = (text: string) => text.split(' ');
/** The orders of the kernel file of the disc. */
const SPELLS = words(
  'fire fira firaga blizzard blizzara blizzaga thunder tundara thundaga water aero bio demi holy flare meteor quake tornado ultima apocalypse cure cura curaga life full regen esuna dispel protect shell reflect aura double triple haste slow stop blind confuse sleep silence break death drain pain berserk float zombie meltdown scan',
) as SpellName[];
const CHARACTERS = words(
  'squall zell irvine quistis rinoa selphie seifer edea',
) as Character[];
const ELEMENTS = words('fire ice thunder earth poison wind water holy');
const STATUSES = words(
  'death poison petrify darkness silence berserk zombie sleep slow stop curse confuse drain',
);
const SLOTS = words(
  'hp str vit mag spr spd eva hit luck elemAtk stAtk elemDef1 elemDef2 elemDef3 elemDef4 stDef1 stDef2 stDef3 stDef4',
) as Slot[];
/** The game keeps the defenses with these additions. */
const NO_ELEMENT_DEFENSE = 800;
const NO_STATUS_DEFENSE = 100;

const names = GUARDIAN_FORCES.map(({ id }) => id);
const everything: GfAbilities = Object.fromEntries(
  names.map((name) => [name, allAbilities(name)]),
);

describe('stats', () => {
  it('are the same as the results of the code of the disc', () => {
    expect(discStats).toHaveLength(80);
    for (const sample of discStats) {
      const stock = Object.fromEntries(
        sample.stock.map(([spell, copies]) => [SPELLS[spell - 1], copies]),
      );
      const junctions = Object.fromEntries(
        sample.spells.flatMap((spell, i) =>
          spell ? [[SLOTS[i], SPELLS[spell - 1]]] : [],
        ),
      );
      const stats = statsOf(CHARACTERS[sample.character], {
        level: sample.level,
        weapon: sample.weapon,
        stock,
        junctions,
        equipped: sample.abilities.filter(Boolean),
      });
      const { hp, str, vit, mag, spr, spd, luck, eva, hit } = stats;
      expect([hp, str, vit, mag, spr, spd, luck, eva, hit]).toEqual(
        sample.stats,
      );
      const elements = Object.fromEntries(
        effectsWith(junctions, stock, ElementalStat.def),
      );
      const statuses = Object.fromEntries(
        effectsWith(junctions, stock, StatusStat.def),
      );
      expect(
        ELEMENTS.map((name) => NO_ELEMENT_DEFENSE + (elements[name] ?? 0)),
      ).toEqual(sample.elemDef);
      expect(
        STATUSES.map((name) => NO_STATUS_DEFENSE + (statuses[name] ?? 0)),
      ).toEqual(sample.stDef);
    }
  });
});

describe('loadouts', () => {
  it('add the copies of a spell that is not in the inventory', () => {
    const loadout = withJunction(EMPTY_LOADOUT, 'ultima', 'str');
    expect(loadout.stock).toEqual({ ultima: 100 });
    expect(loadout.junctions).toEqual({ str: 'ultima' });
    expect(withoutJunction(loadout, 'str').junctions).toEqual({});
  });

  it('use each spell in one slot only', () => {
    const first = withJunction(EMPTY_LOADOUT, 'ultima', 'str');
    expect(withJunction(first, 'ultima', 'vit').junctions).toEqual({
      vit: 'ultima',
    });
  });

  it('release a spell that leaves the inventory', () => {
    const loadout = withJunction(EMPTY_LOADOUT, 'ultima', 'str');
    const next = withStock(loadout, 'ultima', 0);
    expect(next.stock).toEqual({});
    expect(kitOf({ ...next, gfs: names }, everything).junctions).toEqual({});
  });

  it('use only the junctions that the Guardian Forces open', () => {
    const loadout = withJunction(EMPTY_LOADOUT, 'ultima', 'str');
    expect(kitOf(loadout, {}).junctions).toEqual({});
    expect(kitOf({ ...loadout, gfs: names }, everything).junctions).toEqual({
      str: 'ultima',
    });
  });

  it('have each ability in one slot only, in the slots of its group', () => {
    expect(withAbility([20, 0, 22], 22, 0)).toEqual([22, 0, 20]);
    const { squall } = parseLoadouts({
      squall: { commands: [20, 39, 20, 22], equipped: [39, 1, 'x', 0] },
    });
    expect(squall?.commands).toEqual([20]);
    expect(squall?.equipped).toEqual([39]);
  });

  it('give no part of the saved data that is not correct', () => {
    const members = parseLoadouts({
      squall: { gfs: ['quezacotl', 'x'], stock: { fire: 400, x: 2 } },
      nobody: {},
    }) as Record<string, Loadout>;
    expect(Object.keys(members)).toEqual(['squall']);
    expect(members.squall.stock).not.toHaveProperty('x');
    expect(members.squall.stock.fire ?? 0).toBeLessThanOrEqual(100);
    expect(members.squall.gfs).not.toContain('x');
    expect(parseLoadouts('x')).toEqual({});
  });
});

describe('distribution', () => {
  const countsOf = (
    result: Record<string, GfName[]>,
    people: Character[],
    abilities: GfAbilities,
  ) =>
    people.map(
      (name) =>
        slotsWith(
          (result[name] ?? []).flatMap((gf) => abilitiesOf(gf, abilities)),
        ).length,
    );
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

  it.each([
    [2, 0],
    [2, 5],
    [3, 3],
    [3, 9],
  ])('opens the most slots for %i characters, from GF %i', (count, from) => {
    const people = CHARACTERS.slice(0, count);
    const some = names.slice(from, from + 7);
    for (const abilities of [{}, everything]) {
      let most = 0;
      for (let code = 0; code < count ** some.length; code++) {
        const owners: Record<string, GfName[]> = {};
        some.forEach((gf, i) => {
          const owner = people[Math.floor(code / count ** i) % count];
          owners[owner] = [...(owners[owner] ?? []), gf];
        });
        most = Math.max(most, sum(countsOf(owners, people, abilities)));
      }
      const result = distribute(some, people, abilities);
      expect(sum(countsOf(result, people, abilities))).toBe(most);
      expect(Object.values(result).flat().sort()).toEqual([...some].sort());
    }
  });

  it('gives a similar number of slots to all the members', () => {
    const people = CHARACTERS.slice(0, 3);
    const counts = countsOf(
      distribute(names, people, everything),
      people,
      everything,
    );
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });
});

describe('shared builds', () => {
  const squall = withJunction(
    { ...EMPTY_LOADOUT, gfs: [names[0], names[3]], weapon: 2 },
    'ultima',
    'str',
  );
  const build: Build = {
    story: 100,
    party: null,
    levels: { squall: 42 },
    fighters: ['squall'],
    members: { squall },
    abilities: { [names[0]]: allAbilities(names[0]) },
    missing: [names[5]],
  };

  it('keep the empty slots between the abilities in a link', () => {
    const loadout = { ...EMPTY_LOADOUT, commands: [0, 30], equipped: [0, 39] };
    const code = codeOfBuild({ ...build, members: { squall: loadout } });
    expect(buildOfCode(code)?.members.squall).toEqual(loadout);
  });

  it('stay the same in a link', () => {
    const code = codeOfBuild(build);
    expect(code).toMatch(/^[\w-]+$/);
    const next = buildOfCode(code);
    expect(next).toMatchObject({
      levels: build.levels,
      fighters: build.fighters,
      missing: build.missing,
    });
    expect(next?.members.squall).toEqual(squall);
    expect(next?.abilities[names[0]]?.toSorted()).toEqual(
      build.abilities[names[0]]?.toSorted(),
    );
  });

  it('stay the same in a file', () => {
    expect(buildOfFile(fileOfBuild(build))?.members).toEqual(build.members);
  });

  it.each(['', 'x', '!!', 'AAAA'])('refuse the code "%s"', (code) => {
    expect(buildOfCode(code)).toBeNull();
  });
  it('refuse a link that is not complete, and a different file', () => {
    expect(buildOfCode(codeOfBuild(build).slice(0, -6))).toBeNull();
    expect(buildOfFile('{"app":"x"}')).toBeNull();
    expect(buildOfFile('x')).toBeNull();
  });
});
