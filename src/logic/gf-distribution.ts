// Find the distribution of the Guardian Forces that opens the most junction slots.
import { type GfName, gfOf } from './guardian-forces';
import { ALL_SLOTS } from './slots';
import type { Character } from './story';
import { abilitiesOf, type GfAbilities, slotsWith } from './team';

export type Distribution = Record<string, GfName[]>;

/** The search stops here. Before this limit, the number of slots is the highest possible one. */
const MOST_STEPS = 300_000;

const bitsOf = (mask: number) => {
  let count = 0;
  for (let rest = mask; rest; rest &= rest - 1) count++;
  return count;
};
const maskOf = (abilities: number[]) =>
  slotsWith(abilities).reduce(
    (mask, slot) => mask | (1 << ALL_SLOTS.indexOf(slot)),
    0,
  );

/** The number of slots that a list of owners opens for each character. */
const slotCounts = (masks: number[], owners: number[], people: number) => {
  const open = Array.from({ length: people }, () => 0);
  owners.forEach((owner, i) => {
    open[owner] |= masks[i];
  });
  return open.map(bitsOf);
};

/** Tries all the distributions, but not the ones that cannot have more slots than the best one. */
const mostSlots = (masks: number[], people: number) => {
  const order = masks
    .map((_, i) => i)
    .sort((a, b) => bitsOf(masks[b]) - bitsOf(masks[a]));
  /** How many of the Guardian Forces from each position open each slot. */
  const offers = order.map((_, from) =>
    ALL_SLOTS.map(
      (_, bit) =>
        order.slice(from).filter((gf) => (masks[gf] >> bit) & 1).length,
    ),
  );
  const open = Array.from({ length: people }, () => 0);
  const owners = masks.map(() => 0);
  let best = { slots: -1, owners: [...owners] };
  let steps = 0;

  const reachable = (from: number) =>
    ALL_SLOTS.reduce((sum, _, bit) => {
      const has = open.filter((mask) => (mask >> bit) & 1).length;
      return sum + Math.min(people, has + (offers[from]?.[bit] ?? 0));
    }, 0);

  const search = (position: number) => {
    if (steps++ > MOST_STEPS || reachable(position) <= best.slots) return;
    if (position === order.length) {
      const slots = open.reduce((sum, mask) => sum + bitsOf(mask), 0);
      best = { slots, owners: [...owners] };
      return;
    }
    const gf = order[position];
    const tried = new Set<number>();
    const choices = open
      .map((mask, person) => ({ person, gain: bitsOf(masks[gf] & ~mask) }))
      .sort(
        (a, b) =>
          b.gain - a.gain || bitsOf(open[a.person]) - bitsOf(open[b.person]),
      );
    for (const { person } of choices) {
      const before = open[person];
      // Two characters with the same slots give the same result.
      if (tried.has(before)) continue;
      tried.add(before);
      open[person] |= masks[gf];
      owners[gf] = person;
      search(position + 1);
      open[person] = before;
    }
  };
  search(0);
  return best.owners;
};

/** Other starts for the improvement, which can stop at a result that is not the best one. */
const ROUNDS = 60;
const CHANGES = 4;

/** Always the same numbers, so that the same team always gets the same suggestion. */
const randomNumbers = () => {
  let state = 1;
  return (limit: number) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % limit;
  };
};

const isBetter = (a: number[], b: number[]) => {
  const index = a.findIndex((value, i) => value !== b[i]);
  return index >= 0 && a[index] > b[index];
};

/**
 * Gives the Guardian Forces to the characters. The number of slots is the most important, then the balance
 * between the characters (the smallest sum of squares), and then the affinity.
 */
export const distribute = (
  gfs: GfName[],
  characters: Character[],
  changed: GfAbilities,
): Distribution => {
  if (!characters.length) return {};
  const masks = gfs.map((name) => maskOf(abilitiesOf(name, changed)));
  const affinity = gfs.map((name) =>
    characters.map((character) => gfOf(name).affinity.start[character]),
  );
  const people = characters.length;
  const scoreOf = (owners: number[]) => {
    const counts = slotCounts(masks, owners, people);
    return [
      counts.reduce((sum, count) => sum + count, 0),
      -counts.reduce((sum, count) => sum + count ** 2, 0),
      owners.reduce((sum, owner, i) => sum + affinity[i][owner], 0),
    ];
  };

  /** Moves or exchanges Guardian Forces while the result gets better. */
  const improve = (start: number[]) => {
    let [owners, score] = [start, scoreOf(start)];
    const attemptsOf = () =>
      owners.flatMap((owner, i) => [
        ...characters.map((_, person) => owners.with(i, person)),
        ...owners
          .slice(i + 1)
          .map((other, j) => owners.with(i, other).with(i + 1 + j, owner)),
      ]);
    let better: number[] | undefined;
    do {
      better = attemptsOf().find((next) => isBetter(scoreOf(next), score));
      if (better) [owners, score] = [better, scoreOf(better)];
    } while (better);
    return { owners, score };
  };

  let best = improve(mostSlots(masks, people));
  const random = randomNumbers();
  for (let round = 0; gfs.length && round < ROUNDS; round++) {
    const changedOwners = [...best.owners];
    for (let i = 0; i < CHANGES; i++)
      changedOwners[random(gfs.length)] = random(people);
    const next = improve(changedOwners);
    if (isBetter(next.score, best.score)) best = next;
  }

  return Object.fromEntries(
    characters.map((character, person) => [
      character,
      gfs.filter((_, i) => best.owners[i] === person),
    ]),
  );
};
