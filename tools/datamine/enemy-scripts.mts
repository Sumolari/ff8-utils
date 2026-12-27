// Decode the scripts that control the enemies in a battle, and find the enemies that a player can select.
import { decode as decodeWestern } from './text.mts';

const SECTIONS = ['init', 'turn', 'counter', 'death', 'beforeHit'] as const;
/** A complete enemy has 11 sections. The last form of the last enemy has only 2. */
const SCRIPT_SECTION = { complete: 7, short: 1 };
const COMPLETE_SECTION_COUNT = 11;

/** The name of each operation and the size of its arguments. */
const OPERATIONS = new Map<number, [name: string, size: number]>([
  [0, ['stop', 0]],
  [1, ['print', 1]],
  [2, ['if', 7]],
  [3, ['prepareMagic', 1]],
  [4, ['target', 1]],
  [5, ['prepareAnimation', 1]],
  [6, ['usePrepared', 0]],
  [7, ['prepareAbility', 1]],
  [8, ['die', 0]],
  [9, ['setHitAnimation', 1]],
  [11, ['useRandom', 3]],
  [12, ['use', 1]],
  [13, ['nothing', 1]],
  [14, ['setVariable', 2]],
  [15, ['setBattleVariable', 2]],
  [17, ['setGlobalVariable', 2]],
  [18, ['addToVariable', 2]],
  [19, ['addToBattleVariable', 2]],
  [21, ['addToGlobalVariable', 2]],
  [22, ['recover', 0]],
  [23, ['setEscape', 1]],
  [24, ['printWithSpeed', 1]],
  [25, ['doNothing', 1]],
  [26, ['printAndLock', 1]],
  [27, ['enterWithAnimation', 2]],
  [28, ['waitText', 1]],
  [29, ['leave', 1]],
  [30, ['specialAction', 1]],
  [31, ['enter', 1]],
  [32, ['waitTextFast', 1]],
  [34, ['printAlternative', 2]],
  [35, ['jump', 2]],
  [36, ['fillAtb', 0]],
  [37, ['setScanText', 1]],
  [38, ['targetStatus', 4]],
  [39, ['autoStatus', 2]],
  [40, ['changeStat', 2]],
  [41, ['draw', 0]],
  [42, ['castDrawn', 0]],
  [43, ['targetBattleSlot', 1]],
  [44, ['vanish', 0]],
  [45, ['changeElementalDamage', 3]],
  [46, ['blowAway', 0]],
  [47, ['targetable', 0]],
  [48, ['untargetable', 0]],
  [49, ['giveGf', 1]],
  [50, ['prepareSummon', 0]],
  [51, ['activate', 0]],
  [52, ['enable', 1]],
  [53, ['loadAndTargetable', 1]],
  [54, ['giveGilgamesh', 0]],
  [55, ['giveCard', 1]],
  [56, ['giveItem', 1]],
  [57, ['gameOver', 0]],
  [58, ['targetableSlot', 1]],
  [59, ['assignSlot', 2]],
  [60, ['addCurrentHp', 1]],
  [61, ['giveProofOfOmega', 0]],
]);
const BRANCHES = ['if', 'jump'];
const COMPARISONS = ['==', '<', '>', '!=', '<=', '>='];
const ENTRANCES = ['enter', 'enterWithAnimation', 'enable', 'assignSlot'];
const FIRST_BATTLE_SLOT = 3;

export interface EnemyInstruction {
  operation: string;
  arguments: (number | string)[];
  /** The index of the next instruction after a jump, or after a condition that is false. */
  goTo?: number;
}
type SectionName = (typeof SECTIONS)[number];
export interface EnemyScript extends Record<SectionName, EnemyInstruction[]> {
  texts: string[];
}
export interface EnemySlot {
  slot: number;
  enabled: boolean;
  visible: boolean;
  loaded: boolean;
  targetable: boolean;
  script: EnemyScript | undefined;
}
export type Targetable = 'start' | 'later' | 'never';

export function decodeInstructions(code: Buffer): EnemyInstruction[] {
  const found: { offset: number; end: number; item: EnemyInstruction }[] = [];
  for (let offset = 0; offset < code.length; ) {
    const operation = OPERATIONS.get(code[offset]);
    if (!operation) {
      throw new Error(`Unknown operation ${code[offset]} in an enemy script`);
    }
    const [name, size] = operation;
    const end = offset + 1 + size;
    const values: (number | string)[] = [...code.subarray(offset + 1, end)];
    if (name === 'if') {
      const [subject, left, comparison] = values;
      const right = code.readUInt16LE(offset + 4);
      values.splice(
        0,
        size,
        subject,
        left,
        COMPARISONS[Number(comparison)],
        right,
      );
    } else if (name === 'jump') {
      values.length = 0;
    }
    found.push({ offset, end, item: { operation: name, arguments: values } });
    offset = end;
  }
  // The scripts end with many "stop" operations that have no effect.
  const last = found.findLastIndex(({ item }) => item.operation !== 'stop') + 1;
  const indexes = new Map(found.map(({ offset }, i) => [offset, i]));
  for (const { end, item } of found) {
    if (BRANCHES.includes(item.operation)) {
      const target = indexes.get(end + code.readInt16LE(end - 2));
      if (target === undefined) {
        throw new Error(
          'A jump in an enemy script does not go to an operation',
        );
      }
      item.goTo = Math.min(target, last);
    }
  }
  return found.slice(0, last + 1).map(({ item }) => item);
}

export function enemyScript(data: Buffer, decode = decodeWestern): EnemyScript {
  const index =
    data.readUInt32LE(0) === COMPLETE_SECTION_COUNT
      ? SCRIPT_SECTION.complete
      : SCRIPT_SECTION.short;
  const section = data.subarray(
    data.readUInt32LE(4 + 4 * index),
    data.readUInt32LE(8 + 4 * index),
  );
  const codeStart = section.readUInt32LE(4);
  const textOffsets = section.readUInt32LE(8);
  const textStart = section.readUInt32LE(12);
  const code = section.subarray(codeStart, textOffsets);
  const starts = SECTIONS.map((_, i) => code.readUInt32LE(4 * i));
  const instructions = Object.fromEntries(
    SECTIONS.map((name, i) => [
      name,
      decodeInstructions(code.subarray(starts[i], starts[i + 1])),
    ]),
  ) as Record<SectionName, EnemyInstruction[]>;
  const texts: string[] = [];
  for (let offset = textOffsets; offset < textStart; offset += 2) {
    const start = section.readUInt16LE(offset);
    if (start || offset === textOffsets) {
      texts.push(decode(section, textStart + start));
    }
  }
  return { ...instructions, texts };
}

/** Return the arguments of each use of an operation in a script. */
export function argumentsOf(
  script: EnemyScript,
  operation: string,
): number[][] {
  return SECTIONS.flatMap((name) => script[name])
    .filter((instruction) => instruction.operation === operation)
    .map((instruction) => instruction.arguments.map(Number));
}

/** Return the slots from which a script brings an enemy into the battle. */
export function enteredSlots(scripts: EnemyScript[]): Set<number> {
  return new Set(
    ENTRANCES.flatMap((operation) =>
      scripts.flatMap((script) => argumentsOf(script, operation)),
    ).map(([slot]) => slot),
  );
}

/**
 * Find when a player can select each enemy of a battle.
 *
 * An enemy that is enabled, but not visible and not loaded, waits until the animation of another
 * enemy shows it (NORG, Gerogero). An enemy that is visible but not loaded is only a part of the
 * model of another enemy (the gunblade of Seifer).
 */
export function findTargetable(enemies: EnemySlot[]): Targetable[] {
  const used = (operation: string) =>
    enemies.flatMap(({ script }) =>
      script ? argumentsOf(script, operation) : [],
    );
  const assigned = used('assignSlot');
  const entered = enteredSlots(enemies.flatMap(({ script }) => script ?? []));
  const revealed = new Set(
    ['targetableSlot', 'loadAndTargetable']
      .flatMap(used)
      .flatMap(([battleSlot]) => {
        const slots = assigned.filter(([, target]) => target === battleSlot);
        return slots.length
          ? slots.map(([slot]) => slot)
          : [battleSlot - FIRST_BATTLE_SLOT];
      }),
  );
  return enemies.map(
    ({ slot, enabled, visible, loaded, targetable, script }) => {
      const hides = script?.init.some(
        ({ operation }) => operation === 'untargetable',
      );
      if (enabled && targetable && !hides) {
        return 'start';
      }
      const waits = enabled && !visible && !loaded;
      const appears = !hides && (waits || entered.has(slot));
      return appears || revealed.has(slot) ? 'later' : 'never';
    },
  );
}
