// Find the parts of the story in which a field can start random battles.
import type { Result } from './access.mts';
import { ANY, PUSH, type StorySet } from './story.mts';

const BATTLES_ON = 0x6b;
const BATTLES_OFF = 0x6c;
const JUMP_IF_FALSE = 0x03;
const PUSH_BYTE = 0x0a;
/** Methods 0 and 1 run when the player enters the field. The others are events. */
const LAST_ENTRY_METHOD = 1;

/** It is 1 while the groups fight in Balamb Garden, and also in the training center. */
const GARDEN_BATTLES_VARIABLE = 479;

/** A condition that is not about the story can skip the instruction. */
function canSkip({ code, masks }: Result, index: number): boolean {
  return code
    .slice(0, index)
    .some(
      ({ opcode, argument }, i) =>
        opcode === JUMP_IF_FALSE &&
        i + (argument ?? 0) > index &&
        masks.get(i) === masks.get(i + 1),
    );
}

/** The random battles are on, if no script stops them. */
export function randomBattleStory(results: Result[]): StorySet {
  let on = 0n;
  let off = 0n;
  for (const result of results)
    for (const [index, story] of result.masks) {
      const { opcode } = result.code[index];
      if (opcode === BATTLES_ON) on |= story;
      if (
        opcode === BATTLES_OFF &&
        result.method <= LAST_ENTRY_METHOD &&
        !canSkip(result, index)
      )
        off |= story;
    }
  return on | (ANY & ~off);
}

export const usesGardenBattles = (results: Result[]): boolean =>
  results.some(({ code, method }) =>
    code.some(
      ({ opcode, argument }, i) =>
        method === 0 &&
        opcode === PUSH_BYTE &&
        argument === GARDEN_BATTLES_VARIABLE &&
        code[i + 1]?.opcode === PUSH &&
        code.slice(i, i + 5).some((next) => next.opcode === BATTLES_OFF),
    ),
  );
