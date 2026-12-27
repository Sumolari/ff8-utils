import { describe, expect, it } from 'vitest';
import { MESSAGES } from '@/i18n/messages';
import { LANGUAGES } from '@/i18n/routes';
import {
  ABILITY_FILTERS,
  filterAbilities,
  filterGfs,
  firstStoryOfAbility,
  firstStoryOfGf,
  isAbilityAt,
  isGfAt,
  periodsOfGf,
} from './availability';
import {
  ABILITIES,
  FAMILIAR,
  GUARDIAN_FORCES,
  gfOf,
  gfsWithItem,
  learnersOf,
  MOVE_FIND,
  sourcesOfGf,
  taughtBy,
  teachersOf,
} from './guardian-forces';
import { isPeriodEnd, REFINEMENTS } from './items';
import { isEvent, LAST_POINT } from './story';

const CARD_MOD = 112;
const MINIMOG = 38;
const RIBBON = 77;
const SOLOMON_RING = 167;

it.each(LANGUAGES)('all the abilities and GFs have texts in %s', (language) => {
  const messages = MESSAGES[language];
  for (const { id } of ABILITIES) {
    expect(messages.abilities[id]).toBeTruthy();
    expect(messages.abilityDescriptions[id]).toBeTruthy();
  }
  for (const { id } of GUARDIAN_FORCES) {
    expect(messages.guardianForces[id]).toBeTruthy();
    expect(messages.guardianForceAttacks[id]).toBeTruthy();
    expect(messages.guardianForceDescriptions[id]).toBeTruthy();
  }
  expect(messages.abilities[FAMILIAR]).toBe(
    language === 'en' ? 'Familiar' : 'Buen cliente',
  );
});

describe('the abilities', () => {
  it('of a GF need abilities that the same GF learns', () => {
    for (const { abilities } of GUARDIAN_FORCES) {
      const own = new Set(abilities.map(({ ability }) => ability));
      expect(own.size).toBe(abilities.length);
      for (const { after } of abilities)
        expect(after === undefined || own.has(after)).toBe(true);
    }
  });

  it('have all a source, except two', () => {
    expect(
      ABILITIES.filter(
        ({ id }) => !Number.isFinite(firstStoryOfAbility(id)),
      ).map(({ id }) => id),
    ).toEqual([MINIMOG, RIBBON]);
  });

  it('start at events that the browser can save', () => {
    const starts = ABILITIES.map(({ id }) => firstStoryOfAbility(id));
    expect(
      starts.filter(
        (story) =>
          Number.isFinite(story) && !isEvent(story) && !isPeriodEnd(story),
      ),
    ).toEqual([]);
  });

  it('refine things only if they are of that type', () => {
    const used = new Set(REFINEMENTS.map(({ ability }) => ability));
    expect(
      ABILITIES.filter(({ kind }) => kind === 'refine').map(({ id }) => id),
    ).toEqual([...used].sort((a, b) => a - b));
  });

  it('know their GFs and their items', () => {
    expect(learnersOf(CARD_MOD).map(({ gf }) => gf.id)).toEqual(['quezacotl']);
    for (const item of teachersOf(MOVE_FIND))
      expect(taughtBy(item)).toBe(MOVE_FIND);
  });

  it('come with their first GF or item', () => {
    expect(isAbilityAt(CARD_MOD, 0)).toBe(true);
    expect(isAbilityAt(FAMILIAR, 0)).toBe(false);
    expect(isAbilityAt(FAMILIAR, LAST_POINT)).toBe(true);
    for (const filter of ABILITY_FILTERS)
      expect(filterAbilities(filter, LAST_POINT).length).toBeGreaterThan(0);
  });
});

describe('the Guardian Forces', () => {
  it('come at their point of the story', () => {
    expect(
      Object.fromEntries(
        GUARDIAN_FORCES.map(({ id }) => [id, firstStoryOfGf(id)]),
      ),
    ).toEqual({
      quezacotl: 0,
      shiva: 0,
      ifrit: 24,
      siren: 117,
      brothers: 315,
      diablos: 205,
      carbuncle: 385,
      leviathan: 610,
      pandemona: 750,
      cerberus: 893,
      alexander: 895,
      doomtrain: 3150,
      bahamut: 3500,
      cactuar: 3500,
      tonberry: 750,
      eden: 3500,
    });
    expect(isGfAt('siren', 116)).toBe(false);
    expect(filterGfs('available', 0).length).toBe(2);
    expect(filterGfs('available', LAST_POINT)).toHaveLength(16);
  });

  it('have a source and a period', () => {
    for (const gf of GUARDIAN_FORCES) {
      expect(sourcesOfGf(gf).length).toBeGreaterThan(0);
      expect(periodsOfGf(gf.id)[0][0]).toBe(firstStoryOfGf(gf.id));
    }
    expect(gfOf('doomtrain')).toMatchObject({ item: SOLOMON_RING });
  });

  it('have an affinity between 0 and 1000 with each character', () => {
    for (const { affinity, id } of GUARDIAN_FORCES) {
      for (const value of Object.values(affinity.start)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1000);
      }
      expect(affinity.calls[id]).toBeGreaterThan(0);
      for (const { item } of affinity.items)
        expect(gfsWithItem(item).some(({ gf }) => gf.id === id)).toBe(true);
    }
  });
});
