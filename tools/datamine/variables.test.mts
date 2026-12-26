import { describe, expect, it } from 'vitest';
import type { Field } from './access.mts';
import {
  ANY,
  atLeast,
  exactly,
  type Instruction,
  run,
  type StorySet,
  type VariableTest,
} from './story.mts';
import { variableTests } from './variables.mts';

const code = (...list: [opcode: number, argument: number | null][]) =>
  list.map(([opcode, argument]): Instruction => ({ opcode, argument }));
const RET = 6;
const [CAL, JPF, PUSH, PUSH_BYTE, POP_BYTE] = [0x01, 0x03, 0x07, 0x0a, 0x0b];
const [EQUAL, AND, OR] = [6, 12, 13];
const FLAGS = 475;

const setBit = (bit: number) =>
  code([PUSH_BYTE, FLAGS], [PUSH, bit], [CAL, OR], [POP_BYTE, FLAGS], [RET, 8]);
/** The instruction 7 runs only if the bit is set. */
const needsBit = (bit: number) =>
  code(
    [PUSH_BYTE, FLAGS],
    [PUSH, bit],
    [CAL, AND],
    [PUSH, 0],
    [CAL, EQUAL],
    [JPF, 2],
    [RET, 8],
    [RET, 8],
  );

const fieldWith = (instructions: Instruction[]) =>
  ({
    analyseVariables: (story: StorySet, test?: VariableTest) => [
      {
        entity: 0,
        method: 0,
        code: instructions,
        ...run(instructions, story, test),
      },
    ],
  }) as unknown as Field;

describe('the variables of the scripts', () => {
  const testFor = variableTests(
    new Map([
      [1, fieldWith(setBit(32))],
      [2, fieldWith(needsBit(32))],
    ]),
    new Map([
      [1, exactly(750)],
      [2, ANY],
    ]),
  );

  it('have a bit only after a script sets it', () => {
    const { masks } = run(needsBit(32), ANY, testFor(2));
    expect(masks.get(7)).toBe(atLeast(750));
    expect(masks.get(6)).toBe(ANY);
  });

  it('never have a bit that no script sets', () => {
    const { masks } = run(needsBit(4), ANY, testFor(2));
    expect(masks.get(7) ?? 0n).toBe(0n);
  });

  it('can have any value if no script changes them', () => {
    const other = needsBit(32).map((instruction) =>
      instruction.argument === FLAGS
        ? { ...instruction, argument: 84 }
        : instruction,
    );
    expect(run(other, ANY, testFor(2)).masks.get(7)).toBe(ANY);
  });
});
