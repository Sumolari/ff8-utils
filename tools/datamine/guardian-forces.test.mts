import { describe, expect, it } from 'vitest';
import data from './output/guardian-forces.json' with { type: 'json' };
import {
  GF_IDS,
  givenBy,
  givenIn,
  ORIGINS,
  siteGuardianForces,
} from './site-guardian-forces.mts';

const site = siteGuardianForces((id) => String(id));

describe('the origins', () => {
  it.each(GF_IDS)('%s has the same ones as the scripts', (id) => {
    const { fields = [], battle = [] } = ORIGINS[id] ?? {};
    for (const field of fields) expect(givenIn(field)).toContain(id);
    // A field gives it after the battle, or the script of the enemy does.
    if (battle.length && !fields.length)
      expect(battle.some((enemy) => givenBy(enemy).includes(id))).toBe(true);
    const {
      battle: enemies,
      draw,
      item,
      zones,
    } = site.guardianForces.find(
      (gf) => gf.id === id,
    ) as (typeof site.guardianForces)[number];
    expect(Boolean(enemies || draw || item || zones)).toBe(true);
  });

  it('have all the Guardian Forces that the fields give', () => {
    const given = new Set(
      data.names.flatMap(({ field }) =>
        givenIn(field).map((id) => `${id} ${field}`),
      ),
    );
    const known = new Set(
      GF_IDS.flatMap((id) =>
        (ORIGINS[id]?.fields ?? []).map((field) => `${id} ${field}`),
      ),
    );
    expect(given).toEqual(known);
  });
});

it('a summoned Guardian Force changes the affinity of the others', () => {
  for (const { affinity, id } of site.guardianForces) {
    expect(affinity.calls[id]).toBeGreaterThan(0);
    expect(Object.values(affinity.calls).some((change) => change < 0)).toBe(
      true,
    );
  }
});

it('the abilities need a level or an ability that comes first', () => {
  for (const { abilities } of site.guardianForces)
    for (const { after, level, isKnown } of abilities) {
      expect(after !== undefined && level !== undefined).toBe(false);
      if (after !== undefined)
        expect(abilities.some(({ ability }) => ability === after)).toBe(true);
      if (level && !isKnown) expect(level).toBeLessThanOrEqual(100);
    }
});
