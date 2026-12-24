import { describe, expect, it } from 'vitest';
import type { Use } from '../../src/models/script.ts';
import { type AbilityOf, behaviorOf, behaviorsOf } from './behavior.mts';
import type { EnemyInstruction, EnemyScript } from './enemy-scripts.mts';

const op = (
  operation: string,
  args: (number | string)[] = [],
  goTo?: number,
): EnemyInstruction => ({ operation, arguments: args, goTo });
const script = (turn: EnemyInstruction[]): EnemyScript => ({
  init: [],
  turn,
  counter: [],
  death: [],
  beforeHit: [],
  texts: [],
});
const use = (line: number): Use => {
  const name = `attack:${line}`;
  return [name, name, name];
};
const ANIMATION = 9;
const abilityOf: AbilityOf = (line) => (line === ANIMATION ? null : use(line));
const turnOf = (...code: EnemyInstruction[]) =>
  behaviorOf(script(code), abilityOf).turn;

const [SELF, PARTY] = [200, 200];
const [HP, RANDOM, ANY_STATUS] = [0, 2, 5];
const [COUNTER, SHARED] = [220, 96];
const attack = (line: number) => ({ use: use(line), target: 'member' });

describe('behaviorOf', () => {
  it('uses the else branch and the rest of the script', () => {
    expect(
      turnOf(
        op('if', [HP, SELF, '<', 5], 3),
        op('use', [1]),
        op('jump', [], 4),
        op('use', [2]),
        op('stop'),
      ),
    ).toEqual([
      {
        if: [
          {
            when: [{ type: 'hp', who: 'self', comparison: '<', value: 50 }],
            steps: [attack(1)],
          },
          { steps: [attack(2)] },
        ],
      },
    ]);
  });

  it('reads the value 10 as one quarter of the HP', () => {
    const [step] =
      turnOf(op('if', [HP, SELF, '<', 10], 2), op('use', [1])) ?? [];
    expect(step).toMatchObject({ if: [{ when: [{ value: 25 }] }] });
  });

  it('puts the steps after a branch that stops in the other branch', () => {
    expect(
      turnOf(
        op('if', [RANDOM, 4, '==', 0], 3),
        op('use', [1]),
        op('stop'),
        op('use', [2]),
      ),
    ).toEqual([
      {
        random: [
          [25, [attack(1)]],
          [75, [attack(2)]],
        ],
      },
    ]);
  });

  it('joins the equal options of a random ability and leaves out the empty ones', () => {
    expect(turnOf(op('useRandom', [1, 1, 253]))).toEqual([
      { random: [[66.67, [attack(1)]]] },
    ]);
  });

  it('says when a branch stops before other steps', () => {
    expect(
      turnOf(
        op('if', [HP, SELF, '<', 5], 4),
        op('if', [RANDOM, 2, '==', 0], 4),
        op('use', [1]),
        op('stop'),
        op('use', [2]),
      ),
    ).toEqual([
      {
        if: [
          {
            when: [{ type: 'hp', who: 'self', comparison: '<', value: 50 }],
            steps: [{ random: [[50, [attack(1), { do: 'endTurn' }]]] }],
          },
        ],
      },
      attack(2),
    ]);
  });

  it('tells "one does not have it" from "nobody has it"', () => {
    const SLEEP = 16;
    const typeOf = (comparison: string, isElse: boolean) => {
      const [step] =
        turnOf(
          op('if', [ANY_STATUS, PARTY, comparison, SLEEP], 3),
          op('use', [isElse ? ANIMATION : 1]),
          op('jump', [], 4),
          op('use', [isElse ? 1 : ANIMATION]),
        ) ?? [];
      return 'if' in step ? step.if[0].when?.[0].type : undefined;
    };
    expect(typeOf('==', false)).toBe('someWith');
    expect(typeOf('!=', false)).toBe('someWithout');
    expect(typeOf('==', true)).toBe('allWithout');
    expect(typeOf('!=', true)).toBe('allWith');
  });

  it('leaves out the variables that only choose a message', () => {
    expect(
      turnOf(
        op('if', [COUNTER, SELF, '==', 0], 3),
        op('print', [0]),
        op('setVariable', [COUNTER, 1]),
        op('use', [1]),
      ),
    ).toEqual([attack(1)]);
  });
});

describe('behaviorsOf', () => {
  it('keeps a variable that a different enemy reads', () => {
    const [writer] = behaviorsOf([
      [script([op('setBattleVariable', [SHARED, 1])]), abilityOf],
      [
        script([op('if', [SHARED, SELF, '==', 1], 2), op('use', [1])]),
        abilityOf,
      ],
    ]);
    expect(writer.turn).toEqual([{ do: 'set', name: SHARED, value: 1 }]);
  });
});
