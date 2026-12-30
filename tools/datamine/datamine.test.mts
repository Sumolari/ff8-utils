import { describe, expect, it } from 'vitest';
import magic from '../../src/data/magic.json';
import { unlzs } from './disc.mts';
import {
  decodeInstructions,
  type EnemyScript,
  type EnemySlot,
  findTargetable,
} from './enemy-scripts.mts';
import { decodeJapanese } from './japanese-text.mts';
import cardAi from './output/card-ai.json';
import cardPlayers from './output/card-players.json';
import junctions from './output/junctions.json';
import timeline from './output/timeline.json';
import { ANY, atLeast, below, exactly, ranges, run } from './story.mts';
import { NAMED_STORIES, storyName } from './story-names.mts';
import { decode } from './text.mts';

const PUSH = 0x07;
const PUSH_WORD = 0x0c;
const POP_WORD = 0x0d;
const CAL = 0x01;
const JPF = 0x03;
const RET = 0x06;
const GREATER_OR_EQUAL = 8;
const ADD_ITEM = 0x125;
const STORY = 256;

const op = (opcode: number, argument: number | null = null) => ({
  opcode,
  argument,
});

describe('story sets', () => {
  it('converts a set to ranges', () => {
    expect(ranges(0n)).toEqual([]);
    expect(ranges(ANY)).toEqual([[0, 5000]]);
    expect(ranges(below(3) | exactly(10) | atLeast(4999))).toEqual([
      [0, 2],
      [10, 10],
      [4999, 5000],
    ]);
  });
});

describe('run', () => {
  const giveItemFromStory100 = [
    op(PUSH_WORD, STORY),
    op(PUSH, 100),
    op(CAL, GREATER_OR_EQUAL),
    op(JPF, 4),
    op(PUSH, 1),
    op(PUSH, 35),
    op(ADD_ITEM),
    op(RET),
  ];

  it('limits an instruction to the story values of its condition', () => {
    const { masks, operands } = run(giveItemFromStory100, ANY);
    expect(ranges(masks.get(6) ?? 0n)).toEqual([[100, 5000]]);
    expect(ranges(masks.get(7) ?? 0n)).toEqual([[0, 5000]]);
    expect(operands.get(6)).toEqual([[1, 35]]);
  });

  it('does not run an instruction when the condition is never true', () => {
    expect(run(giveItemFromStory100, below(100)).masks.has(6)).toBe(false);
  });

  it('moves the story only forward, and not across a disc change', () => {
    const setStory = [op(PUSH, 1000), op(POP_WORD, STORY), op(RET)];
    expect([...run(setStory, exactly(950)).assigned]).toEqual([1000]);
    expect([...run(setStory, exactly(1001)).assigned]).toEqual([]);
    expect([...run(setStory, exactly(500)).assigned]).toEqual([]);
  });
});

describe('unlzs', () => {
  it('copies literals and references to the window', () => {
    // Three literals, then 3 + 3 bytes from the start of the output (window position 0xfee).
    const compressed = [0b0111, 1, 2, 3, 0xee, 0xf3];
    const data = Buffer.from([compressed.length, 0, 0, 0, ...compressed]);
    expect([...unlzs(data)]).toEqual([1, 2, 3, 1, 2, 3, 1, 2, 3]);
  });
});

describe('decode', () => {
  it('decodes letters, pairs of letters and names, and stops at zero', () => {
    const data = Uint8Array.from([0x45, 0xe8, 0x0e, 0x21, 0, 0x45]);
    expect(decode(data, 0, ['Galbadia', 'Esthar'])).toBe('AinEsthar');
  });

  it('decodes the Japanese letters of one and of two bytes', () => {
    // The description of the spell Fire.
    const data = Buffer.from(
      '19ed1b4e19d395193219d119b79b3ea2ff361a521a4e00',
      'hex',
    );
    expect(decodeJapanese(data)).toBe('敵単体に炎属性のダメージ魔法');
  });
});

describe('magic.json', () => {
  it('has the junction values of the game, in the units of the menu', () => {
    const expected = Object.fromEntries(
      Object.entries(junctions).map(([name, spell]) => [
        name,
        { ...spell, hp: spell.hp * 100, eva: Math.ceil((spell.eva * 2) / 5) },
      ]),
    );
    expect(magic).toEqual(expected);
  });
});

describe('timeline.json', () => {
  it('has all the names of the story values', () => {
    const names = timeline.map(({ story }) => [story, storyName(story)]);
    expect(timeline.map(({ story, name }) => [story, name])).toEqual(names);
    expect(timeline.map(({ story }) => story)).toEqual(NAMED_STORIES);
  });

  it.each(['en', 'es'] as const)(
    'has a different name for each value (%s)',
    (language) => {
      const names = timeline.map(({ name }) => name[language]);
      expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
    },
  );
});

describe('card-ai.json', () => {
  it('has the profiles of the card players', () => {
    // The code of the game reads them at 0x80182d64. A player never looks after the last play.
    for (const depths of cardAi.search)
      expect(depths.every((depth, index) => depth <= index + 1)).toBe(true);
    expect(cardAi.search[0]).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(cardAi.search[7]).toEqual([1, 2, 3, 4, 4, 4, 4, 3, 3]);
    expect(cardAi.strategy[1]).toEqual({
      tile: 0.5,
      cardPower: 1,
      randomness: 0,
      ownTurn: 1,
      hand: 4,
    });
    expect(cardAi.strategy[5].ownTurn).toBe(4);
  });

  it('has the strategy of each card player', () => {
    const used = cardPlayers.players.map(({ strategy }) => strategy);
    expect(used.filter((id) => !cardAi.strategy[id])).toEqual([]);
  });
});

describe('decodeInstructions', () => {
  it('replaces the jump sizes with the index of an instruction', () => {
    // if (variable 220 == 1) use(2), else use(3)
    const code = [2, 220, 200, 0, 1, 0, 5, 0, 12, 2, 35, 2, 0, 12, 3, 0, 0, 0];
    expect(decodeInstructions(Buffer.from(code))).toEqual([
      { operation: 'if', arguments: [220, 200, '==', 1], goTo: 3 },
      { operation: 'use', arguments: [2] },
      { operation: 'jump', arguments: [], goTo: 4 },
      { operation: 'use', arguments: [3] },
      { operation: 'stop', arguments: [] },
    ]);
  });

  it('refuses an operation that does not exist', () => {
    expect(() => decodeInstructions(Buffer.from([200]))).toThrow('200');
  });
});

describe('findTargetable', () => {
  const script = (code: Partial<EnemyScript>): EnemyScript => ({
    init: [],
    turn: [],
    counter: [],
    death: [],
    beforeHit: [],
    texts: [],
    ...code,
  });
  const enemy = (slot: number, state: Partial<EnemySlot> = {}): EnemySlot => ({
    slot,
    enabled: true,
    visible: true,
    loaded: true,
    targetable: true,
    script: script({}),
    ...state,
  });
  const use = (operation: string, ...values: number[]) => ({
    operation,
    arguments: values,
  });

  it('separates Seifer, his gunblade and Edea', () => {
    const seifer = enemy(0, {
      script: script({ death: [use('targetableSlot', 5)] }),
    });
    const gunblade = enemy(1, { loaded: false, targetable: false });
    const edea = enemy(2, { script: script({ init: [use('untargetable')] }) });
    expect(findTargetable([seifer, gunblade, edea])).toEqual([
      'start',
      'never',
      'later',
    ]);
  });

  it('finds an enemy that waits for another enemy', () => {
    const hidden = { visible: false, loaded: false, targetable: false };
    expect(findTargetable([enemy(0), enemy(1, hidden)])).toEqual([
      'start',
      'later',
    ]);
  });

  it('finds an enemy that a script calls', () => {
    const tonberry = enemy(1, { script: script({ death: [use('enter', 0)] }) });
    const absent = { enabled: false, visible: false, targetable: false };
    expect(findTargetable([enemy(0, absent), tonberry])).toEqual([
      'later',
      'start',
    ]);
    expect(findTargetable([enemy(0, absent), enemy(1)])).toEqual([
      'never',
      'start',
    ]);
  });

  it('uses the battle slot that a script gives to an enemy', () => {
    const head = enemy(0, {
      script: script({
        init: [use('assignSlot', 7, 6)],
        turn: [use('targetableSlot', 6)],
      }),
    });
    const last = enemy(7, {
      enabled: false,
      targetable: false,
      script: script({ init: [use('untargetable')] }),
    });
    expect(findTargetable([head, last])).toEqual(['start', 'later']);
  });
});
