// Find from which part of the story each variable of the scripts can have a value.
// The result is an upper limit: a value that the player can get in an optional way stays possible.
import type { Field } from './access.mts';
import {
  ANY,
  atLeast,
  type Instruction,
  POP_BYTE,
  POP_LONG,
  POP_WORD,
  PUSH,
  STORY_VARIABLE,
  type StorySet,
  type VariableTest,
} from './story.mts';

const CAL = 0x01;
const PUSH_BYTE = 0x0a;
const [AND, OR, XOR] = [12, 13, 14];
const FIRST_VARIABLE = 256;
/** The variables from this one are only for the current field. */
const FIRST_TEMPORARY = 1024;
/** The number of variables that each instruction changes. */
const POP_SIZES = new Map([
  [POP_BYTE, 1],
  [POP_WORD, 2],
  [POP_LONG, 4],
]);

type Change = { value: number } | { bits: number } | 'unknown' | null;
interface Write {
  variable: number;
  change: Exclude<Change, null>;
  story: StorySet;
}
interface Traced {
  code: Instruction[];
  masks: Map<number, StorySet>;
}

const isTemporary = (variable: number) => variable >= FIRST_TEMPORARY;
const firstOf = (story: StorySet) => {
  const bits = story.toString(2);
  return bits.length - 1 - bits.lastIndexOf('1');
};

/** The new value is a number, or the old value with other bits, or it can be any value. */
function changeAt(code: Instruction[], index: number): Change {
  const { opcode, argument: variable } = code[index];
  const [first, second, third] = [3, 2, 1].map((back) => code[index - back]);
  if (opcode !== POP_BYTE) return 'unknown';
  const isBits =
    first?.opcode === PUSH_BYTE &&
    first.argument === variable &&
    second?.opcode === PUSH &&
    third?.opcode === CAL;
  if (isBits && (third.argument === OR || third.argument === XOR))
    return { bits: second.argument as number };
  if (isBits && third.argument === AND) return null;
  return third?.opcode === PUSH
    ? { value: third.argument as number }
    : 'unknown';
}

/** Return the instructions that change a variable, with the story values for which they run. */
const writesOf = (scripts: Traced[]): Write[] =>
  scripts.flatMap(({ code, masks }) =>
    [...masks].flatMap(([index, story]): Write[] => {
      const { opcode, argument } = code[index];
      const size = POP_SIZES.get(opcode);
      const first = argument as number;
      const change = size && changeAt(code, index);
      if (!change || first < FIRST_VARIABLE || first === STORY_VARIABLE)
        return [];
      return Array.from({ length: size }, (_, i) => ({
        variable: first + i,
        change,
        story,
      }));
    }),
  );

/** The values that a variable can have, with the story values. */
type Values = Map<number | 'unknown', StorySet>;

/** The numbers that have only some of the bits. */
function* partsOf(bits: number) {
  for (let part = bits; part; part = (part - 1) & bits) yield part;
}

function valuesOf(writes: Write[], storyOf: (story: StorySet) => StorySet) {
  const values: Values = new Map();
  const add = (value: number | 'unknown', story: StorySet) =>
    values.set(value, (values.get(value) ?? 0n) | story);
  const changes: Values = new Map();
  let hasBits = false;
  for (const { change, story } of writes) {
    const isBits = typeof change === 'object' && 'bits' in change;
    const key =
      change === 'unknown' ? change : isBits ? change.bits : change.value;
    changes.set(key, (changes.get(key) ?? 0n) | story);
    hasBits ||= isBits;
  }
  const inOrder = [...changes]
    .map(([value, story]) => ({ value, story: storyOf(story) }))
    .toSorted((a, b) => firstOf(a.story) - firstOf(b.story));
  let bits = 0;
  for (const { value, story } of inOrder) {
    if (value === 'unknown') add(value, story);
    else if (hasBits) {
      bits |= value;
      for (const part of partsOf(bits)) add(part, story);
    } else add(value, story);
  }
  return values;
}

const byVariable = (writes: Write[], storyOf: (story: StorySet) => StorySet) =>
  new Map(
    [...Map.groupBy(writes, ({ variable }) => variable)].map(
      ([variable, own]) => [variable, valuesOf(own, storyOf)],
    ),
  );

/** A value of the saved variables stays for the rest of the story. */
const savedValues = (writes: Write[]) =>
  byVariable(
    writes.filter(({ variable }) => !isTemporary(variable)),
    (story) => atLeast(firstOf(story)),
  );

/**
 * Return the test of a condition in a field: the story values for which a variable can have a correct value.
 * A variable without instructions that change it can have any value.
 */
function testOf(
  saved: ReturnType<typeof savedValues>,
  ofField: Write[],
): VariableTest {
  const temporary = byVariable(
    ofField.filter(({ variable }) => isTemporary(variable)),
    (story) => story,
  );
  return (variable, mask, isRight) => {
    const values = (isTemporary(variable) ? temporary : saved).get(variable);
    if (!values || isRight(0)) return ANY;
    let found: StorySet = 0n;
    for (const [value, story] of values) {
      if (value === 'unknown' || isRight(value & mask)) found |= story;
    }
    return found;
  };
}

/** The second analysis knows from the first one when the scripts can change each variable. */
const ANALYSES = 2;

/** Return a function that gives the test of the conditions in a field. */
export function variableTests(
  fields: Map<number, Field>,
  access: Map<number, StorySet>,
) {
  let testFor = (_: number): VariableTest | undefined => undefined;
  for (let count = 0; count < ANALYSES; count++) {
    const writes = new Map(
      [...access].map(([id, story]) => {
        const field = fields.get(id) as Field;
        return [id, writesOf(field.analyseVariables(story, testFor(id)))];
      }),
    );
    const saved = savedValues([...writes.values()].flat());
    testFor = (id) => testOf(saved, writes.get(id) ?? []);
  }
  return testFor;
}
