// Follow the control flow of scripts and record the story values for which an instruction can run.
// A set of story values is a BigInt: bit N is set when the story variable can be N.

export type StorySet = bigint;
export type StoryRange = [first: number, last: number];
export interface Instruction {
  opcode: number;
  argument: number | null;
}
export type Operands = (number | null)[];
export interface Trace {
  masks: Map<number, StorySet>;
  /** The known operands of each path to the instruction. */
  operands: Map<number, Operands[]>;
}
interface Truth {
  true: StorySet;
  false: StorySet;
}
/** A variable, or some of its bits. */
interface VariableValue {
  variable: number;
  mask: number;
}
type Value = number | 'story' | Truth | VariableValue | null;
/** Return the story values for which a variable can have a value that is correct. */
export type VariableTest = (
  variable: number,
  mask: number,
  isRight: (value: number) => boolean,
) => StorySet;
const noKnowledge: VariableTest = () => ANY;

export const STORY_VARIABLE = 256;
export const STORY_MAX = 5000;
const DISC_FIRST_STORY = [0, 395, 901, 3860];
const DISC_CHANGE_MARGIN = 10;
const MAX_OPERANDS = 7;
export const ANY: StorySet = (1n << BigInt(STORY_MAX + 1)) - 1n;

const CAL = 0x01;
const JMP = 0x02;
const JPF = 0x03;
export const RET = 0x06;
export const PUSH = 0x07;
const PUSH_BYTE = 0x0a;
export const POP_BYTE = 0x0b;
const PUSH_WORD = 0x0c;
export const POP_WORD = 0x0d;
export const POP_LONG = 0x0f;
const ALL_BITS = 0xff;
export const HALT = 0x1c;
const PUSHES = new Set([0x07, 0x08, 0x0a, 0x0c, 0x0e, 0x10, 0x11, 0x12, 0x13]);
const POPS = new Set([0x09, 0x0b, 0x0d, 0x0f]);

const NEGATE = 5;
const AND = 12;
const OR = 13;
const NOT = 15;
const COMPARE: Record<number, (value: number) => StorySet> = {
  6: exactly,
  7: (value) => atLeast(value + 1),
  8: atLeast,
  9: below,
  10: (value) => below(value + 1),
  11: (value) => ANY & ~exactly(value),
};
const IS_RIGHT: Record<number, (a: number, b: number) => boolean> = {
  6: (a, b) => a === b,
  7: (a, b) => a > b,
  8: (a, b) => a >= b,
  9: (a, b) => a < b,
  10: (a, b) => a <= b,
  11: (a, b) => a !== b,
};
const MIRRORED: Record<number, number> = {
  6: 6,
  7: 9,
  8: 10,
  9: 7,
  10: 8,
  11: 11,
};

export function atLeast(value: number): StorySet {
  return ANY & ~below(value);
}

export function below(value: number): StorySet {
  return ANY & ((1n << BigInt(Math.max(value, 0))) - 1n);
}

export function exactly(value: number): StorySet {
  return value >= 0 && value <= STORY_MAX ? 1n << BigInt(value) : 0n;
}

/** Convert a set of story values to a list of [first, last]. */
export function ranges(set: StorySet): StoryRange[] {
  const bits = set.toString(2);
  return [...bits.matchAll(/1+/g)]
    .map(({ index, 0: run }): StoryRange => {
      const last = bits.length - 1 - index;
      return [last - run.length + 1, last];
    })
    .reverse();
}

/** Return the story values for which a value can be true, and those for which it can be false. */
function truth(value: Value, test: VariableTest): Truth {
  if (typeof value === 'number') {
    return value ? { true: ANY, false: 0n } : { true: 0n, false: ANY };
  }
  if (value === null || value === 'story') return { true: ANY, false: ANY };
  return isVariable(value) ? compareVariable(value, 11, 0, test) : value;
}

const isVariable = (value: Value): value is VariableValue =>
  typeof value === 'object' && value !== null && 'variable' in value;

function compareVariable(
  { variable, mask }: VariableValue,
  operator: number,
  value: number,
  test: VariableTest,
): Truth {
  const isRight = (own: number) => IS_RIGHT[operator](own, value);
  return {
    true: test(variable, mask, isRight),
    false: test(variable, mask, (own) => !isRight(own)),
  };
}

function compareStory(operator: number, value: number): Truth {
  const isTrue = COMPARE[operator](value);
  return { true: isTrue, false: ANY & ~isTrue };
}

function calculate(
  operator: number,
  stack: Value[],
  test: VariableTest,
): Value {
  const right = stack.pop() ?? null;
  if (operator === NEGATE) {
    return typeof right === 'number' ? 0 - right : null;
  }
  if (operator === NOT) {
    return null;
  }
  const left = stack.pop() ?? null;
  if (operator in COMPARE) {
    if (left === 'story' && typeof right === 'number') {
      return compareStory(operator, right);
    }
    if (right === 'story' && typeof left === 'number') {
      return compareStory(MIRRORED[operator], left);
    }
    if (isVariable(left) && typeof right === 'number') {
      return compareVariable(left, operator, right, test);
    }
    if (isVariable(right) && typeof left === 'number') {
      return compareVariable(right, MIRRORED[operator], left, test);
    }
    return null;
  }
  if (operator !== AND && operator !== OR) {
    return null;
  }
  if (operator === AND && isVariable(left) && typeof right === 'number') {
    return { ...left, mask: left.mask & right };
  }
  const a = truth(left, test);
  const b = truth(right, test);
  return operator === AND
    ? { true: a.true & b.true, false: a.false | b.false }
    : { true: a.true | b.true, false: a.false & b.false };
}

/**
 * Return the story values from which a script can set this value.
 *
 * The story only moves forward, and only the last events of a disc go to the next disc. Other
 * changes belong to debug paths, or to parts of a script that the analysis cannot separate.
 */
function canPrecede(value: number): StorySet {
  const first = Math.max(...DISC_FIRST_STORY.filter((start) => start <= value));
  return atLeast(first - DISC_CHANGE_MARGIN) & below(value + 1);
}

export function usesStory(code: Instruction[]): boolean {
  return code.some(
    ({ opcode, argument }) =>
      (opcode === PUSH_WORD || opcode === POP_WORD) &&
      argument === STORY_VARIABLE,
  );
}

export function run(
  code: Instruction[],
  entry: StorySet,
  test: VariableTest = noKnowledge,
): Trace & { assigned: Set<number> } {
  const masks = new Map<number, StorySet>();
  const operands = new Map<number, Operands[]>();
  const assigned = new Set<number>();
  const pending = [{ index: 0, mask: entry, stack: [] as Value[] }];
  for (let path = pending.pop(); path; path = pending.pop()) {
    let { index, mask, stack } = path;
    while (index >= 0 && index < code.length) {
      const known = masks.get(index) ?? 0n;
      if (!mask || (known | mask) === known) {
        break;
      }
      mask |= known;
      masks.set(index, mask);
      const { opcode, argument } = code[index];
      if (opcode === PUSH) {
        stack.push(argument);
      } else if (opcode === PUSH_WORD && argument === STORY_VARIABLE) {
        stack.push('story');
      } else if (opcode === PUSH_BYTE && argument !== null) {
        stack.push({ variable: argument, mask: ALL_BITS });
      } else if (PUSHES.has(opcode)) {
        stack.push(null);
      } else if (opcode === CAL) {
        stack.push(calculate(argument ?? 0, stack, test));
      } else if (POPS.has(opcode)) {
        const value = stack.pop();
        if (
          opcode === POP_WORD &&
          argument === STORY_VARIABLE &&
          typeof value === 'number'
        ) {
          mask = mask & canPrecede(value) ? exactly(value) : 0n;
          if (mask) {
            assigned.add(value);
          }
        }
      } else if (opcode === JPF) {
        const condition = truth(stack.pop() ?? null, test);
        pending.push({
          index: index + (argument ?? 0),
          mask: mask & condition.false,
          stack: [...stack],
        });
        mask &= condition.true;
      } else if (opcode === JMP) {
        index += argument ?? 0;
        continue;
      } else if (opcode === RET || opcode === HALT) {
        break;
      } else {
        const values = stack
          .slice(-MAX_OPERANDS)
          .map((value) => (typeof value === 'number' ? value : null));
        const paths = operands.get(index);
        if (paths) {
          paths.push(values);
        } else {
          operands.set(index, [values]);
        }
        stack = [];
      }
      index++;
    }
  }
  return { masks, operands, assigned };
}
