// Find the story values for which the player can be in each field.
import { Disc, type DiscSource } from './disc.mts';
import {
  FIRST_FIELD_ID,
  type FieldData,
  type FieldSections,
  gateways,
  loadFields,
  type Script,
  scripts,
} from './field.mts';
import {
  ANY,
  atLeast,
  below,
  exactly,
  type Instruction,
  run,
  STORY_MAX,
  type StorySet,
  type Trace,
  usesStory,
  type VariableTest,
} from './story.mts';
import type { Entrance } from './world.mts';

export const DISC_STORY = [
  { disc: 1, first: 0, last: 394 },
  { disc: 2, first: 395, last: 900 },
  { disc: 3, first: 901, last: 3859 },
  { disc: 4, first: 3860, last: STORY_MAX },
];
const FIRST_FIELD = 'bghoke_2';
export const DEBUG_FIELD = /^(test|start|logo|ending|gover)/;
const WORLD_JUMP = 0x10d;
const WORLD_MAP = 0;
/** The position of the target field, counted from the last operand. */
const FIELD_JUMPS = new Map([
  [0x29, 4],
  [0x2a, 5],
  [0x5c, 2],
  [0x38, 5],
]);

export interface Result extends Script, Trace {}

function* jumps(
  code: Instruction[],
  { masks, operands }: Trace,
): Generator<[target: number, story: StorySet]> {
  for (const [index, paths] of operands) {
    const { opcode } = code[index];
    const story = masks.get(index) ?? 0n;
    if (opcode === WORLD_JUMP) {
      yield [WORLD_MAP, story];
    }
    const position = FIELD_JUMPS.get(opcode);
    if (position) {
      for (const known of paths) {
        const target = known.at(-position) ?? null;
        if (target !== null) {
          yield [target, story];
        }
      }
    }
  }
}

/** A field and its scripts. Methods that do not use the story variable run only one time. */
export class Field {
  readonly name: string;
  readonly parts: FieldSections;
  readonly discs: number[] = [];
  readonly #scripts: Script[];
  readonly #fixed = new Map<Script, Trace>();
  readonly #fixedExits: Set<number>;

  constructor({ name, parts }: FieldData) {
    this.name = name;
    this.parts = parts;
    this.#scripts = scripts(parts.jsm);
    this.#fixedExits = gateways(parts.inf);
    for (const script of this.#scripts) {
      if (!usesStory(script.code)) {
        const trace = run(script.code, ANY);
        this.#fixed.set(script, trace);
        for (const [target] of jumps(script.code, trace)) {
          this.#fixedExits.add(target);
        }
      }
    }
  }

  /** Run the methods until the set of story values does not change. */
  #runStoryMethods(entry: StorySet) {
    let story = entry;
    while (true) {
      const changing = new Map<Script, Trace>();
      let reached = story;
      for (const script of this.#scripts) {
        if (!this.#fixed.has(script)) {
          const trace = run(script.code, story);
          changing.set(script, trace);
          for (const value of trace.assigned) {
            reached |= exactly(value);
          }
        }
      }
      if (reached === story) {
        return { changing, story };
      }
      story = reached;
    }
  }

  /** Return the story values in this field, and the story values for each target field. */
  findExits(entry: StorySet) {
    const { changing, story } = this.#runStoryMethods(entry);
    const exits = new Map<number, StorySet>();
    for (const target of this.#fixedExits) {
      exits.set(target, story);
    }
    for (const [{ code }, trace] of changing) {
      for (const [target, mask] of jumps(code, trace)) {
        exits.set(target, (exits.get(target) ?? 0n) | mask);
      }
    }
    return { story, exits };
  }

  /** Run all the methods again, with the story values of the variables that they test. */
  analyseVariables(entry: StorySet, test?: VariableTest): Result[] {
    const { story } = this.#runStoryMethods(entry);
    return this.#scripts.map((script) => ({
      ...script,
      ...run(script.code, story, test),
    }));
  }

  analyse(entry: StorySet): Result[] {
    const { changing, story } = this.#runStoryMethods(entry);
    return this.#scripts.map((script) => {
      const fixed = this.#fixed.get(script);
      if (!fixed) {
        return { ...script, ...(changing.get(script) as Trace) };
      }
      const masks = new Map<number, StorySet>();
      for (const index of fixed.masks.keys()) {
        masks.set(index, story);
      }
      return { ...script, masks, operands: fixed.operands };
    });
  }
}

export function loadAllFields(source: DiscSource): Map<number, Field> {
  const fields = new Map<number, Field>();
  for (const { disc } of DISC_STORY) {
    for (const [id, data] of loadFields(new Disc(source, disc))) {
      if (DEBUG_FIELD.test(data.name)) {
        continue;
      }
      const field = fields.get(id) ?? new Field(data);
      field.discs.push(disc);
      fields.set(id, field);
    }
  }
  return fields;
}

/** Return the story values for which each field, and the world map, can be reached. */
export function findAccess(fields: Map<number, Field>, entrances: Entrance[]) {
  const allowed = new Map<number, StorySet>();
  const pending = new Map<number, StorySet>();
  for (const [id, { name, discs }] of fields) {
    const story = DISC_STORY.filter(({ disc }) => discs.includes(disc))
      .map(({ first, last }) => atLeast(first) & below(last + 1))
      .reduce((a, b) => a | b, 0n);
    allowed.set(id, story);
    if (name === FIRST_FIELD) {
      pending.set(id, exactly(0));
    }
  }
  const access = new Map<number, StorySet>();
  const add = (id: number, story: StorySet) =>
    pending.set(id, (pending.get(id) ?? 0n) | story);
  let world: StorySet = 0n;
  // The oldest entry goes first, so that a field collects many story values before it runs again.
  for (const [id, story] of pending) {
    pending.delete(id);
    const field = fields.get(id);
    const before = access.get(id) ?? 0n;
    const mask = story & (allowed.get(id) ?? 0n);
    if (!field || !(mask & ~before)) {
      continue;
    }
    const found = field.findExits(before | mask);
    access.set(id, found.story);
    for (const [target, reached] of found.exits) {
      const limit = allowed.get(target);
      if (limit !== undefined) {
        if (reached & limit & ~(access.get(target) ?? 0n)) {
          add(target, reached);
        }
      } else if (target >= 0 && target < FIRST_FIELD_ID && reached & ~world) {
        world |= reached;
        for (const entrance of entrances) {
          if (fields.has(entrance.field) && world & entrance.story) {
            add(entrance.field, world & entrance.story);
          }
        }
      }
    }
  }
  return { access, world };
}
