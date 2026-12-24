// Turn the instructions of an enemy script into nested steps that a person can read.
import type {
  ActionStep,
  Behavior,
  Branch,
  Comparison,
  Condition,
  Step,
  ScriptTarget as Target,
  Use,
  VariableTarget,
} from '../../src/models/script.ts';
import type { EnemyInstruction, EnemyScript } from './enemy-scripts.mts';
import { SPELL_KEYS } from './tables.mts';

/**
 * The numbers come from "Battle/ai_info.md" of the FF8 Modding Wiki. The interpreter of the
 * PlayStation version (operation `if`) confirms the meaning of the HP, team and draw conditions.
 */
const SUBJECT = {
  hp: 0,
  teamHp: 1,
  random: 2,
  battle: 3,
  status: 4,
  anyStatus: 5,
  count: 6,
  alive: 9,
  attack: 10,
  levelGroup: 14,
  position: 15,
  gender: 16,
  gfNotDrawn: 17,
  odin: 18,
  countdown: 19,
  allStatus: 20,
} as const;
const FIRST_VARIABLE = 80;
const ATTACK = {
  kind: 0,
  attacker: 1,
  turn: 2,
  command: 3,
  id: 4,
  element: 5,
  attackerOrSelf: 203,
};
const MALE = 202;
const SELF = 200;
const FIRST_ENEMY = 16;
const FIRST_POSITION = 3;
const FIRST_GF_ATTACK = 64;
const LAST_ATTACKER = 203;
const NO_ABILITY = 253;
const TARGETS: Record<number, string> = {
  200: 'self',
  201: 'member',
  202: 'enemy',
  203: 'attacker',
  204: 'party',
  205: 'enemies',
  206: 'everyone',
  207: 'otherEnemy',
  208: 'members',
  209: 'newEnemy',
};
const SIDES: Record<number, string> = { 200: 'party', 201: 'enemies' };
const CHARACTERS =
  'squall zell irvine quistis rinoa selphie seifer edea laguna kiros ward'.split(
    ' ',
  );
const ELEMENTS = 'fire ice thunder earth poison wind water holy'.split(' ');
const STATS = 'str vit mag spr spd eva'.split(' ');
const COMMANDS: Record<number, string> = {
  1: 'attack',
  2: 'magic',
  4: 'item',
  6: 'draw',
  254: 'guardianForce',
};
const STATUSES: Record<number, string> = {
  0: 'death',
  1: 'poison',
  2: 'petrify',
  3: 'darkness',
  4: 'silence',
  5: 'berserk',
  6: 'zombie',
  8: 'quarterHp',
  9: 'halfHp',
  16: 'sleep',
  17: 'haste',
  18: 'slow',
  19: 'stop',
  20: 'regen',
  21: 'protect',
  22: 'shell',
  23: 'reflect',
  24: 'aura',
  25: 'curse',
  26: 'doom',
  27: 'invincible',
  28: 'petrifying',
  29: 'float',
  30: 'confuse',
  31: 'drain',
  38: 'charged',
  40: 'noVitality',
  46: 'hasMagic',
  32: 'eject',
  33: 'double',
  34: 'triple',
  47: 'summoning',
  200: 'male',
  201: 'female',
  203: 'highestHp',
  204: 'lowestHp',
  209: 'highestSpeed',
  214: 'lowestVitality',
  229: 'weakestToFire',
  230: 'weakestToIce',
  231: 'weakestToThunder',
  236: 'weakestToHoly',
};
/** The operations that do not change the battle for the player: texts, animations and slots. */
const HIDDEN = new Set(
  `print printWithSpeed printAlternative printAndLock waitText waitTextFast setScanText
   setHitAnimation prepareAnimation specialAction activate prepareSummon doNothing nothing
   setEscape die loadAndTargetable targetableSlot`.split(/\s+/),
);
const SIMPLE: Record<string, string> = {
  draw: 'drawSpell',
  castDrawn: 'castDrawn',
  blowAway: 'removeSpell',
  recover: 'recover',
  fillAtb: 'actAgain',
  vanish: 'leave',
  enter: 'enter',
  enterWithAnimation: 'enter',
  enable: 'enter',
  assignSlot: 'enter',
  targetable: 'targetable',
  untargetable: 'untargetable',
  gameOver: 'gameOver',
  giveGf: 'giveGf',
  giveGilgamesh: 'giveGilgamesh',
  giveProofOfOmega: 'giveProofOfOmega',
};

const OPPOSITE: Record<Comparison, Comparison> = {
  '==': '!=',
  '!=': '==',
  '<': '>=',
  '>=': '<',
  '>': '<=',
  '<=': '>',
};

function named(names: Record<number, string>, value: number): string {
  const name = names[value];
  if (name === undefined) throw new Error(`Unknown value ${value} in a script`);
  return name;
}

/** The other variables are common to all the enemies. */
const OWN_VARIABLES = [220, 221, 222, 223, 224, 225, 226, 227];

const enemyTarget = (value: number) => ({
  enemy: String(value - FIRST_ENEMY),
});

function targetOf(value: number): Target {
  if (value in TARGETS) return TARGETS[value];
  if (OWN_VARIABLES.includes(value)) return { variable: value };
  return value < FIRST_ENEMY
    ? { character: CHARACTERS[value] }
    : enemyTarget(value);
}

const sideOf = (value: number) => SIDES[value] ?? enemyTarget(value);

const equality = (comparison: Comparison) =>
  comparison === '!=' ? { not: true as const } : {};

function attackCondition(
  left: number,
  comparison: Comparison,
  value: number,
  command: string | undefined,
): Condition {
  const isEqual = equality(comparison);
  switch (left) {
    case ATTACK.kind:
      return {
        type: 'attackKind',
        value: value ? 'magic' : 'physical',
        ...isEqual,
      };
    case ATTACK.attacker:
    case ATTACK.attackerOrSelf:
      return { type: 'attacker', who: targetOf(value), ...isEqual };
    case ATTACK.turn:
      return { type: 'turn', comparison, value };
    case ATTACK.command:
      return { type: 'command', value: named(COMMANDS, value), ...isEqual };
    case ATTACK.element:
      return { type: 'attackElement', value: ELEMENTS[value], ...isEqual };
    case ATTACK.id:
      if (command === 'item') return { type: 'attackItem', value, ...isEqual };
      if (value >= FIRST_GF_ATTACK)
        return { type: 'attackGf', value, ...isEqual };
      return comparison === '==' || comparison === '!='
        ? { type: 'attackSpell', value: SPELL_KEYS[value - 1], ...isEqual }
        : {
            type: comparison === '>=' ? 'attackSpellFrom' : 'attackSpellUntil',
            value: SPELL_KEYS[value - 1],
          };
    default:
      throw new Error(`Unknown attack value ${left} in a script`);
  }
}

const TENTHS = 10;
/** The code of the game divides the maximum HP by 10, and it uses a quarter for the value 10. */
const percentageOfHp = (value: number) =>
  value === TENTHS ? 25 : value * TENTHS;

function conditionOf(
  [subject, left, comparison, value]: [number, number, Comparison, number],
  command: string | undefined,
): Condition {
  const isEqual = equality(comparison);
  if (subject >= FIRST_VARIABLE)
    return { type: 'variable', who: { variable: subject }, comparison, value };
  switch (subject) {
    case SUBJECT.hp:
      return {
        type: 'hp',
        who: targetOf(left),
        comparison,
        value: percentageOfHp(value),
      };
    case SUBJECT.teamHp:
      return {
        type: 'hp',
        who: targetOf(left),
        comparison,
        value: percentageOfHp(value),
      };
    case SUBJECT.battle:
      return { type: 'battle', value, ...isEqual };
    case SUBJECT.status:
      return {
        type: 'status',
        who: targetOf(left),
        value: named(STATUSES, value),
        ...isEqual,
      };
    case SUBJECT.anyStatus: {
      const who = sideOf(left);
      const status = named(STATUSES, value);
      // "Not equal" on a team is true when one member or more does not have the status.
      return typeof who === 'string'
        ? {
            type: comparison === '!=' ? 'someWithout' : 'someWith',
            who,
            value: status,
          }
        : { type: 'status', who, value: status, ...isEqual };
    }
    case SUBJECT.allStatus:
      return { type: 'allWith', who: 'party', value: named(STATUSES, value) };
    case SUBJECT.count:
      return { type: 'count', who: SIDES[left], comparison, value };
    case SUBJECT.alive:
      return { type: 'alive', who: targetOf(value), ...isEqual };
    case SUBJECT.attack:
      return attackCondition(left, comparison, value, command);
    case SUBJECT.levelGroup:
      return { type: 'levelGroup', comparison, value };
    case SUBJECT.position:
      return {
        type: 'alive',
        who: { position: value - FIRST_POSITION + 1 },
        ...isEqual,
      };
    case SUBJECT.gender:
      // A party member that is not a man is a woman.
      return {
        type: 'someWith',
        who: 'party',
        value: (value === MALE) === (comparison === '==') ? 'male' : 'female',
      };
    case SUBJECT.gfNotDrawn:
      return { type: 'gfNotDrawn', ...isEqual };
    case SUBJECT.odin:
      return { type: 'odin' };
    case SUBJECT.countdown:
      return { type: 'countdown' };
    default:
      throw new Error(`Unknown subject ${subject} in a script`);
  }
}

const OPPOSITE_TYPES: Record<string, string> = {
  someWith: 'allWithout',
  allWithout: 'someWith',
  someWithout: 'allWith',
  allWith: 'someWithout',
};

function opposite({ not, ...condition }: Condition): Condition {
  if (condition.type in OPPOSITE_TYPES)
    return { ...condition, type: OPPOSITE_TYPES[condition.type] };
  if (condition.comparison)
    return { ...condition, comparison: OPPOSITE[condition.comparison] };
  return not ? condition : { ...condition, not: true };
}

/** A condition or a random number, before the steps have their last form. */
interface Fork {
  condition?: Condition;
  chance?: number;
  yes: Node[];
  no: Node[];
}
type Node = Step | Fork | 'end';
const isFork = (node: Node): node is Fork =>
  typeof node === 'object' && 'yes' in node;
const alwaysEnds = (nodes: Node[]): boolean => {
  const last = nodes.at(-1);
  if (last === undefined) return false;
  if (last === 'end') return true;
  if (typeof last === 'object' && 'do' in last && last.do === 'chooseAgain')
    return true;
  return isFork(last) && alwaysEnds(last.yes) && alwaysEnds(last.no);
};

/** Return the ability in a line, or null if the line has only an animation. */
export type AbilityOf = (line: number) => Use | null;

interface State {
  abilityOf: AbilityOf;
  target: Target;
  command?: string;
}

function stepOf({ operation, arguments: args }: EnemyInstruction): Step | null {
  const [first, second, third] = args.map(Number);
  if (HIDDEN.has(operation)) return null;
  if (operation in SIMPLE) return { do: SIMPLE[operation] };
  switch (operation) {
    case 'leave':
      return { do: first === SELF ? 'leave' : 'otherLeaves' };
    case 'setVariable':
    case 'setBattleVariable':
    case 'setGlobalVariable':
      return second === LAST_ATTACKER
        ? { do: 'remember', name: first }
        : { do: 'set', name: first, value: second };
    case 'addToVariable':
    case 'addToBattleVariable':
    case 'addToGlobalVariable':
      return { do: 'add', name: first, value: second };
    case 'changeStat':
      return { do: 'stat', name: STATS[first], value: second * 10 };
    case 'changeElementalDamage':
      return {
        do: 'element',
        name: ELEMENTS[first],
        value: 900 - (second + 256 * third),
      };
    case 'autoStatus':
      return {
        do: second ? 'gainStatus' : 'loseStatus',
        name: named(STATUSES, first),
      };
    case 'giveItem':
    case 'giveCard':
      return { do: operation, value: first };
    case 'addCurrentHp':
      return { do: 'addHp', value: first };
    default:
      throw new Error(`The operation ${operation} has no step`);
  }
}

/** Each option has the same chance. */
function oneOf([first, ...others]: Node[][]): Node[] {
  if (!others.length) return first;
  const chance = 1 / (others.length + 1);
  return [{ chance, yes: first, no: oneOf(others) }];
}

/** Return the nodes from one instruction to another. The state goes into the branches. */
function nodesOf(
  code: EnemyInstruction[],
  start: number,
  end: number,
  state: State,
): Node[] {
  const nodes: Node[] = [];
  let index = start;
  while (index < end) {
    const instruction = code[index];
    const { operation, goTo = 0 } = instruction;
    const args = instruction.arguments;
    if (operation === 'stop') {
      nodes.push('end');
      return nodes;
    }
    if (operation === 'jump') {
      if (goTo <= index) {
        nodes.push({ do: 'chooseAgain' });
        return nodes;
      }
      if (goTo >= end) return nodes;
      index = goTo;
      continue;
    }
    if (operation === 'if') {
      const jump = code[goTo - 1];
      const hasElse = jump?.operation === 'jump' && (jump.goTo ?? 0) > goTo;
      const after = hasElse ? Math.min(jump.goTo as number, end) : goTo;
      const [subject, left, comparison, value] = args as [
        number,
        number,
        Comparison,
        number,
      ];
      const isRandom = subject === SUBJECT.random;
      if (isRandom && comparison !== '==' && comparison !== '!=')
        throw new Error(`Unknown random comparison ${comparison} in a script`);
      const condition = isRandom
        ? undefined
        : conditionOf([subject, left, comparison, value], state.command);
      const command =
        condition?.type === 'command' && !condition.not
          ? String(condition.value)
          : state.command;
      const share = 1 / left;
      nodes.push({
        condition,
        chance: isRandom
          ? comparison === '=='
            ? share
            : 1 - share
          : undefined,
        yes: nodesOf(code, index + 1, goTo, { ...state, command }),
        no: hasElse ? nodesOf(code, goTo, after, { ...state }) : [],
      });
      index = after;
      continue;
    }
    if (operation === 'target') state.target = targetOf(Number(args[0]));
    else if (operation === 'targetBattleSlot')
      state.target = { position: Number(args[0]) - FIRST_POSITION + 1 };
    else if (operation === 'targetStatus') {
      const [, side, comparison, status] = args.map(Number);
      state.target = {
        side: sideOf(side),
        status: named(STATUSES, status),
        ...(comparison ? { not: true as const } : {}),
      };
    } else if (operation === 'use' || operation === 'useRandom') {
      const { abilityOf, target } = state;
      const options = args.map((line): Node[] => {
        const use = line === NO_ABILITY ? null : abilityOf(Number(line));
        return use ? [{ use, target }] : [];
      });
      nodes.push(...oneOf(options));
    } else {
      const step = stepOf(instruction);
      if (step) nodes.push(step);
    }
    index += 1;
  }
  return nodes;
}

/** When a branch ends the turn, the instructions after it are for the other branch. */
function moveRest(nodes: Node[]): Node[] {
  const result: Node[] = [];
  for (const [index, node] of nodes.entries()) {
    if (!isFork(node)) {
      result.push(node);
      if (node === 'end') return result;
      continue;
    }
    const rest = nodes.slice(index + 1);
    const yesEnds = alwaysEnds(node.yes);
    const noEnds = alwaysEnds(node.no);
    if (rest.length && (yesEnds || noEnds)) {
      const yes = yesEnds ? node.yes : [...node.yes, ...rest];
      const no = noEnds ? node.no : [...node.no, ...rest];
      result.push({ ...node, yes: moveRest(yes), no: moveRest(no) });
      return result;
    }
    result.push({ ...node, yes: moveRest(node.yes), no: moveRest(node.no) });
  }
  return result;
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

const roundShare = (share: number) => Math.round(share * 100) / 100;

/** The part of 100% that each random branch has, with equal branches together. */
function randomStep(options: [number, Step[]][]): Step[] {
  const merged: [number, Step[]][] = [];
  for (const [share, steps] of options) {
    const [only] = steps;
    const isNested =
      steps.length === 1 && typeof only === 'object' && 'random' in only;
    const parts: [number, Step[]][] = isNested
      ? only.random.map(([inner, own]) => [(share * inner) / 100, own])
      : [[share, steps]];
    for (const [part, own] of parts) {
      const equal = merged.find(([, other]) => same(other, own));
      if (equal) equal[0] += part;
      else merged.push([part, own]);
    }
  }
  const useful = merged.filter(([, steps]) => steps.length);
  if (!useful.length) return [];
  if (roundShare(useful[0][0]) === 100) return useful[0][1];
  return [{ random: useful.map(([share, own]) => [roundShare(share), own]) }];
}

function branchStep(condition: Condition, yes: Step[], no: Step[]): Step[] {
  if (same(yes, no)) return yes;
  if (!yes.length) return branchStep(opposite(condition), no, []);
  const [inner] = yes;
  // "If A: if B: …" is "If A and B: …".
  const isNested =
    !no.length &&
    yes.length === 1 &&
    'if' in inner &&
    inner.if.length === 1 &&
    inner.if[0].when;
  if (isNested && 'if' in inner)
    return [
      { if: [{ when: [condition, ...isNested], steps: inner.if[0].steps }] },
    ];
  const [other] = no;
  const others: Branch[] =
    no.length === 1 && 'if' in other
      ? other.if
      : no.length
        ? [{ steps: no }]
        : [];
  return [{ if: [{ when: [condition], steps: yes }, ...others] }];
}

/** `isLast` is true when nothing comes after the nodes, so the end of the turn is clear. */
function stepsOf(nodes: Node[], isLast: boolean): Step[] {
  const steps: Step[] = [];
  for (const node of nodes.toReversed())
    steps.unshift(...stepsOfNode(node, isLast && !steps.length));
  return steps;
}

function stepsOfNode(node: Node, isLast: boolean): Step[] {
  if (node === 'end') return isLast ? [] : [{ do: 'endTurn' }];
  if (!isFork(node)) return [node];
  const yes = stepsOf(node.yes, isLast);
  const no = stepsOf(node.no, isLast);
  if (node.condition) return branchStep(node.condition, yes, no);
  const chance = (node.chance ?? 0) * 100;
  return randomStep([
    [chance, yes],
    [100 - chance, no],
  ]);
}

/** Visit all the steps, also the ones in the branches. */
export function* allSteps(steps: Step[]): Generator<Step> {
  for (const step of steps) {
    yield step;
    if ('if' in step)
      for (const branch of step.if) yield* allSteps(branch.steps);
    if ('random' in step)
      for (const [, own] of step.random) yield* allSteps(own);
  }
}

const isVariable = (who: Target | undefined): who is VariableTarget =>
  typeof who === 'object' && 'variable' in who;

/** The variables that a condition or a target reads. */
export function readVariables(behavior: Behavior): Set<number> {
  const found = new Set<number>();
  const add = (who: Target | undefined) => {
    if (isVariable(who)) found.add(who.variable);
  };
  for (const steps of Object.values(behavior))
    for (const step of allSteps(steps)) {
      if ('use' in step) add(step.target);
      if ('if' in step)
        for (const { when = [] } of step.if)
          for (const { who } of when) add(who);
    }
  return found;
}

function prune(nodes: Node[], isHidden: (node: Step) => boolean): Node[] {
  return nodes.flatMap((node): Node[] => {
    if (node === 'end') return [node];
    if (isFork(node))
      return [
        {
          ...node,
          yes: prune(node.yes, isHidden),
          no: prune(node.no, isHidden),
        },
      ];
    return isHidden(node) ? [] : [node];
  });
}

const SECTIONS = ['init', 'turn', 'beforeHit', 'counter', 'death'] as const;

const isAboutVariable = (step: Step): step is ActionStep =>
  'do' in step && ['set', 'add', 'remember'].includes(step.do);

/**
 * Return the steps of each part of a script. `common` has the variables that other enemies need.
 *
 * Many variables only choose a message. So, the first behavior sets no variable, and the next ones
 * set the variables that the steps of the last one read.
 */
export function behaviorOf(
  script: EnemyScript,
  abilityOf: AbilityOf,
  common: Set<number> = new Set(),
): Behavior {
  const sections = SECTIONS.map((name) => {
    const code = script[name];
    const state = { abilityOf, target: 'member' };
    return [name, moveRest(nodesOf(code, 0, code.length, state))] as const;
  });
  const needed = new Set(common);
  for (;;) {
    const isHidden = (step: Step) =>
      isAboutVariable(step) && !needed.has(Number(step.name));
    const behavior: Behavior = Object.fromEntries(
      sections
        .map(([name, nodes]) => [name, stepsOf(prune(nodes, isHidden), true)])
        .filter(([, steps]) => steps.length),
    );
    const read = [...readVariables(behavior)];
    if (read.every((variable) => needed.has(variable))) return behavior;
    for (const variable of read) needed.add(variable);
  }
}

/** Return the behavior of enemies that can share variables. */
export function behaviorsOf(
  enemies: (readonly [script: EnemyScript, abilityOf: AbilityOf])[],
): Behavior[] {
  const common = new Set<number>();
  for (;;) {
    const behaviors = enemies.map((enemy) => behaviorOf(...enemy, common));
    const read = behaviors
      .flatMap((behavior) => [...readVariables(behavior)])
      .filter((variable) => !OWN_VARIABLES.includes(variable));
    if (read.every((variable) => common.has(variable))) return behaviors;
    for (const variable of read) common.add(variable);
  }
}
