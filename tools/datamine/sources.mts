// Find the events of the fields, and link each spell, item, card and enemy to its sources.
import type { Result } from './access.mts';
import { argumentsOf, type EnemyScript } from './enemy-scripts.mts';
import {
  HALT,
  type Operands,
  RET,
  run,
  type StoryRange,
  type StorySet,
  type VariableTest,
} from './story.mts';
import type {
  DrawPoint,
  Encounter,
  Monster,
  Refinement,
  ShopEntry,
} from './tables.mts';
import { LEVELS } from './tables.mts';
import type { WorldBattles, WorldDrawPoint } from './world.mts';

const UNUSE = 0x1a;
const SET_PLACE = 0x133;
export const OPEN_SHOP = 0x11e;
export const GIVE_ITEM = 0x125;
export const GIVE_CARD = 0x136;
export const PLAY_CARDS = 0x13a;
export const RARE_CARD_DECK_OFFSET = 123;
export const FIRST_RARE_CARD = 77;
const FIRST_GF_DRAW = 64;

/** The operands are in the order in which the script gives them. */
const EVENTS = {
  battles: { opcode: 0x69, operands: ['encounter', 'flags'] },
  shops: { opcode: OPEN_SHOP, operands: ['shop'] },
  items: { opcode: GIVE_ITEM, operands: ['amount', 'item'] },
  cards: { opcode: GIVE_CARD, operands: ['card'] },
  names: { opcode: 0x129, operands: ['name'] },
  cardMoves: { opcode: 0x15e, operands: ['deck', 'card'] },
  spells: { opcode: 0x161, operands: ['character', 'spell', 'amount'] },
  drawPoints: { opcode: 0x137, operands: ['drawPoint'] },
  cardPlayers: {
    opcode: PLAY_CARDS,
    operands: [
      'deck',
      'rules',
      'trade',
      'rareChance',
      'search',
      'strategy',
      'levels',
    ],
  },
} as const;
export type EventKind = keyof typeof EVENTS;
export const EVENT_KINDS = Object.keys(EVENTS) as EventKind[];
type OperandName<K extends EventKind> = (typeof EVENTS)[K]['operands'][number];
export type FieldEvent<K extends EventKind> = { field: number } & Record<
  OperandName<K>,
  number | null
> & { story: StoryRange[] | null };
export type Events = { [K in EventKind]: FieldEvent<K>[] };
export interface EventStory {
  kind: EventKind;
  values: Operands;
  story: StorySet;
}

const KIND_BY_OPCODE = new Map<number, EventKind>(
  EVENT_KINDS.map((kind) => [EVENTS[kind].opcode, kind]),
);

export function createEvent(
  { kind, values }: EventStory,
  field: number,
  story: StoryRange[] | null,
) {
  const operands = EVENTS[kind].operands.map((name, i) => [name, values[i]]);
  return { field, ...Object.fromEntries(operands), story };
}

/** Return the story values for which the first method of an entity always removes it from the field. */
export function absentStory(
  { code, masks }: Result,
  test?: VariableTest,
): StorySet {
  const stopped = code.map((instruction) =>
    instruction.opcode === UNUSE
      ? { opcode: HALT, argument: null }
      : instruction,
  );
  const entry = masks.get(0) ?? 0n;
  const reached = run(stopped, entry, test).masks;
  const storyAt = (opcode: number) =>
    [...reached].reduce(
      (all, [index, story]) =>
        code[index].opcode === opcode ? all | story : all,
      0n,
    );
  return storyAt(UNUSE) & ~storyAt(RET);
}

/**
 * Return the events of a field with their story values. The party cannot speak to an absent card player,
 * but other scripts can start the rest of the events of an absent entity.
 */
export function fieldEvents(results: Result[], test?: VariableTest) {
  const absent = new Map<number, StorySet>();
  for (const result of results) {
    if (result.method === 0) {
      absent.set(result.entity, absentStory(result, test));
    }
  }
  const events = new Map<string, EventStory>();
  const places = new Set<number>();
  for (const { entity, code, masks, operands } of results) {
    for (const [index, paths] of operands) {
      const { opcode } = code[index];
      const kind = KIND_BY_OPCODE.get(opcode);
      const without = kind === 'cardPlayers' ? (absent.get(entity) ?? 0n) : 0n;
      const story = (masks.get(index) ?? 0n) & ~without;
      for (const known of paths) {
        const place = known.at(-1) ?? null;
        if (opcode === SET_PLACE && place !== null) {
          places.add(place);
        }
        if (kind && story) {
          const { length } = EVENTS[kind].operands;
          const values = [...Array(length).fill(null), ...known].slice(-length);
          const key = `${kind} ${values}`;
          const event = events.get(key) ?? { kind, values, story: 0n };
          events.set(key, { ...event, story: event.story | story });
        }
      }
    }
  }
  return { events, places };
}

/** Lists by ID and kind, for example `lists[enemy].world`. */
class SourceLists {
  readonly #lists: Record<number, Record<string, unknown[]>> = {};

  list(id: number, kind: string): unknown[] {
    this.#lists[id] ??= {};
    this.#lists[id][kind] ??= [];
    return this.#lists[id][kind];
  }

  has(id: number): boolean {
    return id in this.#lists;
  }

  addOnce(id: number, kind: string, value: unknown) {
    const list = this.list(id, kind);
    const key = JSON.stringify(value);
    if (!list.some((other) => JSON.stringify(other) === key)) {
      list.push(value);
    }
  }

  toJSON() {
    return this.#lists;
  }
}

export interface SourceInput {
  points: Map<
    number,
    DrawPoint & { world: WorldDrawPoint | null; fields: unknown[] }
  >;
  monsters: Map<number, Monster>;
  scripts: Map<number, EnemyScript>;
  refinements: Refinement[];
  stock: ShopEntry[][];
  events: Events;
  randomEncounters: Map<number, number[]>;
  worldBattles: WorldBattles[];
  encounters: Encounter[];
}

export function buildSources(input: SourceInput) {
  const spells = new SourceLists();
  const items = new SourceLists();
  const cards = new SourceLists();
  const enemies = new SourceLists();

  const selectable = new Set<number>();
  const addBattle = (number: number | null, kind: string, place: unknown) => {
    const found = input.encounters[number ?? -1]?.enemies ?? [];
    for (const { enemy, targetable } of found) {
      enemies.addOnce(enemy, kind, place);
      if (targetable !== 'never') {
        selectable.add(enemy);
      }
    }
  };
  for (const [field, numbers] of input.randomEncounters) {
    for (const number of numbers) {
      addBattle(number, 'randomInFields', field);
    }
  }
  for (const { encounter, field } of input.events.battles) {
    addBattle(encounter, 'battlesInFields', field);
  }
  for (const {
    region,
    ground,
    encounters,
    afterLunarCry,
  } of input.worldBattles) {
    for (const number of encounters) {
      addBattle(number, 'world', [region, ground]);
    }
    for (const number of afterLunarCry?.encounters ?? []) {
      addBattle(number, 'worldAfterLunarCry', [region, ground]);
    }
  }
  const placed = new Set(
    input.encounters.flatMap(({ enemies }) =>
      enemies
        .filter(({ targetable }) => targetable !== 'never')
        .map(({ enemy }) => enemy),
    ),
  );
  // The locations are not complete, thus an enemy without a location needs only a battle.
  const givesNothing = (enemy: number) =>
    !(enemies.has(enemy) ? selectable : placed).has(enemy);

  for (const [number, { spell, world, fields }] of input.points) {
    if (world || fields.length) {
      spells.list(spell, 'drawPoints').push(number);
    }
  }
  for (const [enemy, monster] of input.monsters) {
    if (givesNothing(enemy)) {
      continue;
    }
    for (const spell of new Set(
      LEVELS.flatMap((level) => monster.draw[level]),
    )) {
      if (spell < FIRST_GF_DRAW) {
        const levels = LEVELS.filter((level) =>
          monster.draw[level].includes(spell),
        );
        spells.list(spell, 'enemies').push({ enemy, levels });
      }
    }
    for (const kind of ['mug', 'drop'] as const) {
      const ids = LEVELS.flatMap((level) =>
        monster[kind][level].map(([id]) => id),
      );
      for (const item of new Set(ids)) {
        const levels = LEVELS.filter((level) =>
          monster[kind][level].some(([id]) => id === item),
        );
        items.list(item, kind).push({ enemy, levels });
      }
    }
    for (const [kind, card] of Object.entries(monster.cards)) {
      if (card !== null) {
        cards.list(card, kind).push(enemy);
      }
    }
  }
  for (const [enemy, script] of input.scripts) {
    for (const [item] of argumentsOf(script, 'giveItem')) {
      items.addOnce(item, 'enemyScripts', enemy);
    }
    for (const [card] of argumentsOf(script, 'giveCard')) {
      cards.addOnce(card, 'enemyScripts', enemy);
    }
  }
  for (const [index, { to }] of input.refinements.entries()) {
    const lists = to.type === 'spell' ? spells : items;
    lists.list(to.id, 'refinements').push(index);
  }
  for (const [shop, entries] of input.stock.entries()) {
    for (const { item } of entries) {
      items.list(item, 'shops').push(shop);
    }
  }
  const addReward = (
    lists: SourceLists,
    id: number | null,
    amount: number | null,
    field: number,
  ) => {
    if (id !== null && (amount || 1) > 0) {
      lists.list(id, 'fields').push(field);
    }
  };
  for (const { spell, amount, field } of input.events.spells) {
    addReward(spells, spell, amount, field);
  }
  for (const { item, amount, field } of input.events.items) {
    addReward(items, item, amount, field);
  }
  for (const { card, field } of input.events.cards) {
    addReward(cards, card, 1, field);
  }
  for (const { deck, field } of input.events.cardPlayers) {
    const card = (deck ?? 0) - RARE_CARD_DECK_OFFSET;
    if (card >= FIRST_RARE_CARD) {
      cards.addOnce(card, 'firstOwners', field);
    }
  }
  for (const { card, field } of input.events.cardMoves) {
    if (card !== null) {
      cards.addOnce(card, 'moves', field);
    }
  }
  return { spells, items, cards, enemies };
}
