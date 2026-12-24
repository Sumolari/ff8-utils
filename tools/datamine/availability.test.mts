import { describe, expect, it } from 'vitest';
import { DISC_STORY } from './access.mts';
import {
  appearances,
  BATTLE_RULES,
  DRAW_POINT_RULES,
  drawPointSpells,
  encounterType,
  FIELD_RULES,
  LAST_RULES,
  OPTIONAL_BOSSES,
  PARTIES,
  PERIODS,
  periodsOf,
  REGION_RULES,
  REPEATED_ENEMIES,
  type Rule,
} from './availability.mts';
import encounters from './output/encounters.json' with { type: 'json' };
import fieldRewards from './output/field-rewards.json' with { type: 'json' };
import fields from './output/fields.json' with { type: 'json' };
import world from './output/world.json' with { type: 'json' };
import type { Encounter } from './tables.mts';

const RULES: Rule[] = [
  ...BATTLE_RULES,
  ...FIELD_RULES,
  ...DRAW_POINT_RULES,
  ...REGION_RULES,
  ...LAST_RULES,
  ...PERIODS.flatMap(({ first, last }) => [first, last]),
  ...PARTIES.map(({ rule }) => rule),
];

const fieldOf = (name: string) => {
  const found = Object.entries(fields).find(([, field]) => field.name === name);
  if (!found) throw new Error(`No field ${name}`);
  return { id: Number(found[0]), ...found[1] };
};

/** The story values that the discs give for a proof. */
const provedValues = ({ from, proof }: Rule): number[] => {
  if ('event' in proof) return fieldOf(proof.event).setsStory;
  if ('entrance' in proof) {
    const { id } = fieldOf(proof.entrance);
    return world.entrances
      .filter(({ field }) => field === id)
      .map(({ story }) => story[0][0]);
  }
  if ('item' in proof) {
    const { id } = fieldOf(proof.field);
    return fieldRewards.items
      .filter(({ item, field }) => item === proof.item && field === id)
      .map(({ story }) => story?.[0][0] ?? 0);
  }
  if ('disc' in proof)
    return DISC_STORY.filter(({ disc }) => disc === proof.disc).map(
      ({ first }) => first,
    );
  return [from];
};

describe('the first story values', () => {
  it.each(RULES)('$from has a proof on the discs: $proof', (rule) => {
    expect(provedValues(rule)).toContain(rule.from);
  });

  it('are estimates only for the start and for the Ragnarok', () => {
    const estimates = RULES.filter(({ proof }) => 'estimate' in proof);
    expect([...new Set(estimates.map(({ from }) => from))]).toEqual([3500, 0]);
  });
});

describe('the draw points', () => {
  it.each([
    ['cure', [[0]]],
    ['aura', [[750]]],
    ['blind', [[111, 395], [457, 901], [1750]]],
  ])('give %s in parts of the story', (spell, periods) => {
    expect(drawPointSpells()[spell]).toEqual(periods);
  });
});

describe('the type of encounter', () => {
  it.each([
    ['Ifrit', 61, 'boss'],
    ['Sacred', 63, 'optional'],
    ['Ultima Weapon', 90, 'optional'],
    ['X-ATM092', 92, 'story'],
    ['Garden Faculty', 69, 'story'],
    ['Paratrooper', 108, 'story'],
    ['Elite Soldier', 72, 'story'],
    ['Behemoth', 50, undefined],
    ['Tonberry King', 83, 'optional'],
    ['Granaldo', 95, undefined],
  ])('of %s is correct', (_, enemy, type) => {
    expect(encounterType(enemy)).toBe(type);
  });

  it('is "optional" only for battles that no story value comes after', () => {
    const optional = OPTIONAL_BOSSES.flatMap(({ enemies }) => enemies);
    for (const { encounter, field } of fieldRewards.battles) {
      const { enemies } =
        (encounters as Record<string, Encounter>)[encounter ?? ''] ?? {};
      const boss = enemies?.find(({ enemy }) => optional.includes(enemy));
      const first = boss && appearances().get(boss.enemy)?.[0][0];
      if (first === undefined) continue;
      const { setsStory } = (fields as Record<string, { setsStory: number[] }>)[
        field
      ];
      expect(setsStory.filter((story) => story >= first)).toEqual([]);
    }
  });

  it('is "story" only for enemies with battles in several fields', () => {
    for (const { enemy } of REPEATED_ENEMIES) {
      const places = fieldRewards.battles.filter(
        ({ encounter }) =>
          encounter !== null &&
          (encounters as Record<string, Encounter>)[encounter].enemies.some(
            (entry) => entry.enemy === enemy,
          ),
      );
      expect(new Set(places.map(({ field }) => field)).size).toBeGreaterThan(1);
    }
  });
});

describe('the periods of the enemies', () => {
  /** The game ends with these battles, and the flying objects are on the world map until the end. */
  const WITHOUT_END = [
    82, 121, 122, 123, 124, 125, 126, 127, 138, 139, 140, 141, 142,
  ];

  it('are in order, and the first one starts with the first battle', () => {
    for (const enemy of new Set(PERIODS.flatMap(({ enemies }) => enemies))) {
      const [[first]] = appearances().get(enemy) ?? [];
      const values = periodsOf(enemy, first)?.flat() ?? [];
      expect(values[0]).toBe(first);
      expect(values).toEqual(values.toSorted((a, b) => a - b));
    }
  });

  it('end after the first values', () => {
    for (const { enemies, from } of LAST_RULES)
      for (const enemy of enemies)
        for (const [first] of appearances().get(enemy) ?? [[from]])
          expect(first).toBeLessThan(from);
  });

  it('exist for each boss and each enemy of the story', () => {
    const missing = [...appearances().keys()].filter(
      (enemy) =>
        ['boss', 'story'].includes(encounterType(enemy) ?? '') &&
        periodsOf(enemy, 0) === undefined,
    );
    expect(missing.sort((a, b) => a - b)).toEqual(WITHOUT_END);
  });

  it('end with a disc only if the disc does not have the random battles', () => {
    const has = (enemy: number) => (encounter: number) =>
      (encounters as Record<string, Encounter>)[encounter].enemies.some(
        (entry) => entry.enemy === enemy,
      );
    for (const { enemies, proof } of LAST_RULES)
      if ('disc' in proof)
        for (const enemy of enemies)
          for (const { discs, randomEncounters } of Object.values(fields))
            if (randomEncounters.some(has(enemy)))
              expect(Math.max(...discs)).toBeLessThan(proof.disc);
  });
});

it('the parties are in the order of the story', () => {
  const values = PARTIES.map(({ rule }) => rule.from);
  expect(values).toEqual(values.toSorted((a, b) => a - b));
});

it('gives the first story value of each level code', () => {
  const found = appearances();
  expect(found.get(66)).toEqual([[205, 254]]);
  expect(found.get(118)).toEqual([[1750, 255]]);
});
