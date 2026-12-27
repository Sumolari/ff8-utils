import { type ComponentChildren, Fragment } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { fill, inSentence, rangeText, shortRangeText } from '@/i18n/format';
import type { Messages } from '@/i18n/messages';
import { PATHS } from '@/i18n/routes';
import { useStoryName } from '@/i18n/story-name';
import {
  ENEMIES,
  type EnemyName,
  isEnemy,
  type LevelRange,
  levelGroupOf,
  levelRanges,
} from '@/logic/enemies';
import { isSpell } from '@/logic/spells';
import { discOf, storyOfBattle } from '@/logic/story';
import type {
  ActionStep,
  Branch,
  Comparison,
  Condition,
  EnemyTarget,
  ScriptPart,
  ScriptTarget,
  Step,
  Use,
} from '@/models/script';
import { BaseStat } from '@/models/stat';
import {
  ALL_STATUS,
  BATTLE_STATUS,
  type BattleStatus,
  type Status,
} from '@/models/status';
import { loadScripts, scripts } from '@/state/scripts';
import { enemyHash, isEnemyHidden, isEventHidden } from '@/state/store';
import { StatusIcon } from './effect-icons';
import { EnemyLabel } from './enemy-label';
import styles from './enemy-script.module.css';
import { EnemyThumbnail } from './enemy-thumbnail';
import { InfoTip } from './info-tip';
import { useFormats, useMessages, usePage } from './messages-context';
import { Portrait } from './portrait';
import { RichText } from './rich-text';

const PARTS: ScriptPart[] = ['init', 'turn', 'beforeHit', 'counter', 'death'];
/** The numbers of the variables in the game: some are saved, and some are for one battle. */
const FIRST_BATTLE_VARIABLE = 96;
const FIRST_OWN_VARIABLE = 220;
const FIRST_SAVED_VARIABLE = 80;
const SAVED_NAMES: Record<number, 'tonberries' | 'tonberryKing'> = {
  81: 'tonberries',
  82: 'tonberryKing',
};
const IS_SUPERLATIVE = /^(highest|lowest|weakest)/;
const IS_GENDER = /^(male|female)$/;
const NUMBER = /(\d+(?:–\d+)?[%+]?)/;
const TARGET_COLORS: Record<string, string> = {
  party: styles.several,
  members: styles.several,
  enemies: styles.several,
  everyone: styles.several,
  attacker: styles.attacker,
  enemy: styles.otherEnemy,
  otherEnemy: styles.otherEnemy,
  newEnemy: styles.otherEnemy,
};
/** The actions with a percentage. */
const PERCENTAGES = ['stat', 'element'];
/** The conditions about one spell, item or Guardian Force. */
const IS_ABOUT_ABILITY = /^attack(Spell|Item|Gf)/;

type Texts = Record<string, string>;
const lookUp = (texts: Texts, key: string) => {
  const text = texts[key];
  if (text === undefined) throw new Error(`There is no text for ${key}`);
  return text;
};
const capitalized = (text: string) => text[0].toUpperCase() + text.slice(1);

interface Subject {
  enemy: EnemyName;
  /** The levels at which the enemy can get to this part of the script. */
  allLevels: number[];
  /** Those that it can have with the present party. */
  levels: number[];
}
interface Place extends Subject {
  /** Nothing comes after the steps, also outside their branch. */
  isLast: boolean;
}

/** What the enemy does in the battle, from the script of the game. */
export function EnemyScript(subject: Subject) {
  const { script } = useMessages();
  useEffect(() => {
    loadScripts();
  }, []);
  const all = scripts.value;
  if (all === null || all === 'loading') return <p>{script.loading}</p>;
  if (all === 'failed') return <p>{script.error}</p>;
  const parts = PARTS.flatMap((part) => {
    const steps = all[subject.enemy][part];
    return steps ? [{ part, steps }] : [];
  });
  return (
    <>
      {!parts.length && <p>{script.flow.nothing}</p>}
      {parts.map(({ part, steps }) => (
        <section key={part} class={styles.part}>
          <h5>{script.parts[part]}</h5>
          <Steps steps={steps} {...subject} isLast />
        </section>
      ))}
    </>
  );
}

function Steps({ steps, isLast, ...subject }: Place & { steps: Step[] }) {
  return (
    <ul class={styles.steps}>
      {steps.map((step, index) => (
        <OneStep
          // biome-ignore lint/suspicious/noArrayIndexKey: the steps of a script do not move.
          key={index}
          step={step}
          isLast={isLast && index === steps.length - 1}
          {...subject}
        />
      ))}
    </ul>
  );
}

interface NestedProps extends Place {
  steps: Step[];
  /** The condition or the percentage of the steps. */
  title: ComponentChildren;
}

/** A click on the title or on the border at the left of the steps hides them. */
function Nested({ title, ...props }: NestedProps) {
  const { script } = useMessages();
  const [isOpen, setIsOpen] = useState(true);
  const button = useRef<HTMLButtonElement>(null);
  const toggle = () => setIsOpen(!isOpen);
  useEffect(() => {
    // The start of long steps can be above the visible area.
    if (!isOpen) button.current?.scrollIntoView({ block: 'nearest' });
  }, [isOpen]);
  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the button has the same action. */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the button has the same action. */}
      <div
        class={styles.title}
        onClick={({ target }) => {
          if (!(target as Element).closest('a')) toggle();
        }}
      >
        {title}
      </div>
      <div class={styles.nested}>
        <button
          ref={button}
          type="button"
          class={isOpen ? styles.border : styles.show}
          data-border={isOpen || undefined}
          aria-label={isOpen ? script.hide : undefined}
          title={isOpen ? script.hide : undefined}
          onClick={toggle}
        >
          {!isOpen && script.show}
        </button>
        {isOpen && <Steps {...props} />}
      </div>
    </>
  );
}

function OneStep({ step, ...place }: Place & { step: Step }) {
  if ('if' in step) return <Branches branches={step.if} {...place} />;
  if ('random' in step) return <Options options={step.random} {...place} />;
  return (
    <li>
      {'use' in step ? (
        <Ability use={step.use} target={step.target} {...place} />
      ) : (
        <Action step={step} />
      )}
    </li>
  );
}

/** Only one action, that goes next to its percentage. */
const isSimple = ([step, ...others]: Step[]) =>
  !others.length && !('if' in step) && !('random' in step);

/** One of these occurs. In the other cases, the enemy continues with the next step, if there is one. */
function Options({
  options,
  ...place
}: Place & { options: [percentage: number, steps: Step[]][] }) {
  const { script } = useMessages();
  const rest = options.reduce((sum, [percentage]) => sum - percentage, 100);
  return (
    <li>
      <ul class={styles.steps}>
        {options.map(([percentage, steps], index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the options of a script do not move.
          <li key={index} class={isSimple(steps) ? styles.option : undefined}>
            {isSimple(steps) ? (
              <>
                <span class={styles.percentage}>{Math.round(percentage)}%</span>
                <Steps steps={steps} {...place} />
              </>
            ) : (
              <Nested
                title={`${Math.round(percentage)}%:`}
                steps={steps}
                {...place}
              />
            )}
          </li>
        ))}
        {place.isLast && Math.round(rest) > 0 && (
          <li class={styles.option}>
            <span class={styles.percentage}>{Math.round(rest)}%</span>
            <span class={styles.nothing}>{script.flow.nothing}</span>
          </li>
        )}
      </ul>
    </li>
  );
}

const COMPARE: Record<Comparison, (a: number, b: number) => boolean> = {
  '==': (a, b) => a === b,
  '!=': (a, b) => a !== b,
  '<': (a, b) => a < b,
  '<=': (a, b) => a <= b,
  '>': (a, b) => a > b,
  '>=': (a, b) => a >= b,
};

/** The levels for which a condition on the level group is true. */
function rangesOf(
  { comparison = '==', value }: Condition,
  { enemy, allLevels }: Subject,
): LevelRange<string>[] {
  const isTrue = (group: number) => COMPARE[comparison](group, Number(value));
  const entries = (group: number) => (isTrue(group) ? ['level'] : []);
  return levelRanges(enemy, [entries(0), entries(1), entries(2)], allLevels);
}

/** The levels that can get to each branch. A branch with only level conditions takes all of its levels. */
function levelsOfBranches(
  branches: Branch[],
  enemy: EnemyName,
  levels: number[],
) {
  let rest = levels;
  return branches.map(({ when = [] }) => {
    const conditions = when.filter(({ type }) => type === 'levelGroup');
    const own = rest.filter((level) =>
      conditions.every(({ comparison = '==', value }) =>
        COMPARE[comparison](levelGroupOf(enemy, level), Number(value)),
      ),
    );
    if (conditions.length === when.length)
      rest = rest.filter((level) => !own.includes(level));
    return own;
  });
}

/** The look and the note of a part that the present party cannot see. The parts inside it do not repeat them. */
function useDim(isDim: boolean) {
  const { ui } = useMessages();
  if (!isDim) return { props: {}, note: null };
  return {
    props: { class: styles.outOfRange, title: ui.outOfRange },
    note: <span class="visually-hidden"> ({ui.outOfRange})</span>,
  };
}

function Branches({ branches, ...place }: Place & { branches: Branch[] }) {
  const { enemy, allLevels, levels } = place;
  const all = levelsOfBranches(branches, enemy, allLevels);
  const own = levelsOfBranches(branches, enemy, levels);
  const possible = branches
    .map((branch, index) => ({
      branch,
      place: { ...place, allLevels: all[index], levels: own[index] },
    }))
    .filter(({ place }) => place.allLevels.length);
  return (
    <>
      {possible.map(({ branch, place: inside }, index) => (
        <OneBranch
          // biome-ignore lint/suspicious/noArrayIndexKey: the branches of a script do not move.
          key={index}
          branch={branch}
          isFirst={index === 0}
          isDim={levels.length > 0 && !inside.levels.length}
          outside={place}
          inside={inside}
        />
      ))}
    </>
  );
}

interface OneBranchProps {
  branch: Branch;
  isFirst: boolean;
  isDim: boolean;
  /** The levels before the condition. */
  outside: Place;
  /** The levels for which the condition can be true. */
  inside: Place;
}

function OneBranch({
  branch: { when, steps },
  isFirst,
  isDim,
  outside,
  inside,
}: OneBranchProps) {
  const { flow } = useMessages().script;
  const dim = useDim(isDim);
  if (isFirst && !when)
    return (
      <li {...dim.props}>
        {dim.note}
        <Steps steps={steps} {...inside} />
      </li>
    );
  return (
    <li {...dim.props}>
      <Nested
        title={
          <span class={styles.condition}>
            {when ? (
              <RichText
                text={isFirst ? flow.if : flow.elseIf}
                values={{
                  conditions: <Conditions conditions={when} {...outside} />,
                }}
              />
            ) : (
              flow.else
            )}
            {dim.note}
          </span>
        }
        steps={steps}
        {...inside}
      />
    </li>
  );
}

function Conditions({
  conditions: [first, ...others],
  ...subject
}: Subject & { conditions: Condition[] }) {
  const { script } = useMessages();
  const own = <ConditionText condition={first} {...subject} />;
  if (!others.length) return own;
  return (
    <RichText
      text={script.flow.and}
      values={{
        first: own,
        second: <Conditions conditions={others} {...subject} />,
      }}
    />
  );
}

/** The conditions about the person, and not about a status of the person. */
const conditionKey = ({ type, who, value, not }: Condition) => {
  const isSelf = who === 'self' && (type === 'hp' || type === 'status');
  const isGender = IS_GENDER.test(String(value));
  return [
    type,
    isSelf && 'Self',
    type === 'count' && capitalized(String(who)),
    (type === 'attackKind' || isGender) && capitalized(String(value)),
    not && 'Not',
  ]
    .filter(Boolean)
    .join('');
};

function ConditionText({
  condition,
  ...subject
}: Subject & { condition: Condition }) {
  const messages = useMessages();
  const { formatList } = useFormats();
  const { script } = messages;
  const { type, who, comparison, value = '' } = condition;
  /** The attacks with a spell, an item or a Guardian Force have the same text. */
  const isAttackWith = /^attack(Spell|Item|Gf)$/.test(type);
  const text = lookUp(
    script.conditions,
    conditionKey({ ...condition, type: isAttackWith ? 'command' : type }),
  );
  const name = valueName(messages, type, value);
  const levelText = () =>
    formatList(
      rangesOf(condition, subject).map(({ from, to }) =>
        shortRangeText(from, to),
      ),
    );
  return (
    <RichText
      text={text}
      values={{
        who: who !== undefined && <Target target={who} />,
        one: typeof who === 'string' && (script.one as Texts)[who],
        ...STAT_NAMES,
        status: String(value) in script.statuses && (
          <StatusName status={String(value)} />
        ),
        counter: who !== undefined && <Counter target={who} />,
        comparison: comparison && (
          <Numbers
            text={fill(script.comparisons[comparison], {
              value: type === 'hp' ? `${value}%` : value,
            })}
          />
        ),
        value: IS_ABOUT_ABILITY.test(type) ? (
          <Special id={String(value)}>{name}</Special>
        ) : type === 'battle' ? (
          <Battle number={Number(value)} />
        ) : (
          name
        ),
        levels: type === 'levelGroup' && <Numbers text={levelText()} />,
      }}
      Text={Numbers}
    />
  );
}

/** The number of a battle, with its point of the story. The disc is not a spoiler. */
function Battle({ number }: { number: number }) {
  const { battles } = useMessages().script;
  const storyName = useStoryName();
  const id = useId();
  const story = storyOfBattle(number);
  if (!story) return <span class={styles.number}>{number}</span>;
  const { point, isOpen } = story;
  const when = isEventHidden(point)
    ? battles.hiddenPoint
    : fill(battles.point, { point: storyName(point) });
  const text = fill(isOpen ? battles.open : battles.once, {
    battle: number,
    disc: discOf(point),
    when,
  });
  return (
    <InfoTip id={id} text={text} class={styles.battle} isInText>
      {number}
    </InfoTip>
  );
}

/** The name of a value of the game in a condition or in an action. */
function valueName(messages: Messages, type: string, value: string | number) {
  const { cards, effects, guardianForces, items, script, spells } = messages;
  const names: Record<string, Texts> = {
    command: script.commands,
    attackElement: effects,
    attackSpell: spells,
    attackSpellFrom: spells,
    attackSpellUntil: spells,
    attackItem: items,
    attackGf: guardianForces,
    giveItem: items,
    giveCard: cards,
  };
  return names[type] ? lookUp(names[type], String(value)) : value;
}

function counterText({ script }: Messages, variable: number) {
  const { counters } = script;
  if (variable >= FIRST_OWN_VARIABLE)
    return fill(counters.own, {
      letter: String.fromCharCode(65 + variable - FIRST_OWN_VARIABLE),
    });
  if (variable >= FIRST_BATTLE_VARIABLE)
    return fill(counters.shared, {
      number: variable - FIRST_BATTLE_VARIABLE + 1,
    });
  const name = SAVED_NAMES[variable];
  return name
    ? counters[name]
    : fill(counters.saved, { number: variable - FIRST_SAVED_VARIABLE + 1 });
}

function Counter({ target }: { target: ScriptTarget }) {
  const messages = useMessages();
  if (typeof target === 'string' || !('variable' in target)) return null;
  return (
    <span class={styles.counter}>{counterText(messages, target.variable)}</span>
  );
}

function OtherEnemy({ enemy }: EnemyTarget) {
  const { language, messages } = usePage();
  if (enemy === null || !isEnemy(enemy))
    return <>{messages.script.targets.otherOne}</>;
  const isHidden = isEnemyHidden(enemy);
  const hasPicture = !isHidden && ENEMIES[enemy].hasModel;
  return (
    <a
      class={`${styles.enemy} ${hasPicture ? styles.withPicture : ''}`}
      href={`${PATHS[language].enemyList}#${enemyHash(enemy)}`}
    >
      {hasPicture && <EnemyThumbnail enemy={enemy} />}
      <EnemyLabel enemy={enemy} />
    </a>
  );
}

function StatName({ stat, isShort }: { stat: BaseStat; isShort?: boolean }) {
  const { full, short } = useMessages().stats[stat];
  return <span class={styles.stat}>{isShort ? short : full}</span>;
}

/** The stats that the texts can have. */
const STAT_NAMES: Record<string, ComponentChildren> = {
  hpShort: <StatName stat={BaseStat.hp} isShort />,
  vitShort: <StatName stat={BaseStat.vit} isShort />,
  vit: <StatName stat={BaseStat.vit} />,
  spd: <StatName stat={BaseStat.spd} />,
};

function Numbers({ text }: { text: string }) {
  return (
    <>
      {text.split(NUMBER).map((part, index) =>
        index % 2 ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a text do not move.
          <span key={index} class={styles.number}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

const STATUSES: readonly string[] = [...ALL_STATUS, ...BATTLE_STATUS];
const isStatus = (name: string): name is Status | BattleStatus =>
  STATUSES.includes(name);

/** The scripts use conditions, such as a low HP, as statuses. They have no icon. */
function StatusName({ status }: { status: string }) {
  const { script } = useMessages();
  const name = (
    <RichText
      text={lookUp(script.statuses, status)}
      values={STAT_NAMES}
      Text={Numbers}
    />
  );
  if (!isStatus(status)) return name;
  return (
    <span class={styles.status}>
      <StatusIcon status={status} />
      {name}
    </span>
  );
}

function CharacterName({ name }: { name: string }) {
  const { characters } = useMessages();
  return (
    <span class={`${styles.one} ${styles.withPicture}`}>
      <Portrait name={name} />
      {lookUp(characters, name)}
    </span>
  );
}

function Target({ target }: { target: ScriptTarget }) {
  const { script } = useMessages();
  const { targets } = script;
  if (typeof target === 'string') return <>{lookUp(targets, target)}</>;
  if ('enemy' in target) return <OtherEnemy enemy={target.enemy} />;
  if ('character' in target) return <CharacterName name={target.character} />;
  if ('position' in target)
    return <>{fill(targets.position, { number: target.position })}</>;
  if ('variable' in target) return <>{targets.saved}</>;
  const { side, status, not } = target;
  if (IS_GENDER.test(status)) return <>{lookUp(targets, status)}</>;
  const values = { status: <StatusName status={status} /> };
  if (typeof side === 'object')
    return (
      <RichText
        text={not ? targets.ifNotStatus : targets.ifStatus}
        values={{ ...values, who: <OtherEnemy enemy={side.enemy} /> }}
      />
    );
  const text = IS_SUPERLATIVE.test(status) ? targets.best : targets.with;
  return (
    <RichText
      text={not ? targets.without : text}
      values={{ ...values, one: lookUp(script.one, side) }}
    />
  );
}

const targetColor = (target: ScriptTarget) => {
  if (typeof target === 'string') return TARGET_COLORS[target] ?? styles.one;
  return 'side' in target ? styles.conditional : styles.one;
};

function abilityName(messages: Messages, ability: string) {
  const [type, id] = ability.split(':');
  const { attacks, items, script, spells } = messages;
  const names: Record<string, Texts> = {
    spell: spells,
    item: items,
    attack: attacks,
  };
  return id === undefined
    ? lookUp(script.abilities, type)
    : lookUp(names[type], id);
}

/** The name of an attack, an item or a spell. A spell has a link to its details. */
function Special({
  id,
  children,
}: {
  id: string;
  children: ComponentChildren;
}) {
  const { language } = usePage();
  if (!isSpell(id)) return <span class={styles.special}>{children}</span>;
  return (
    <a class={styles.special} href={`${PATHS[language].spellList}#${id}`}>
      {children}
    </a>
  );
}

/** An enemy can use a different ability in each group of levels. */
function Ability({
  use,
  target,
  enemy,
  allLevels,
  levels,
}: Subject & { use: Use; target: ScriptTarget }) {
  const { script } = useMessages();
  const { separator } = useFormats();
  const entries = (index: number) => {
    const ability = use[index];
    return ability ? [ability] : [];
  };
  const ranges = levelRanges(
    enemy,
    [entries(0), entries(1), entries(2)],
    allLevels,
  );
  const isInRange = ({ from, to }: LevelRange<string>) =>
    levels.some((level) => level >= from && level <= to);
  const isDim = levels.length > 0 && !ranges.some(isInRange);
  const dim = useDim(isDim && ranges.length > 0);
  if (!ranges.length)
    return <span class={styles.nothing}>{script.flow.nothing}</span>;
  const isForAllLevels =
    ranges.length === 1 &&
    ranges[0].from === allLevels[0] &&
    ranges[0].to === allLevels.at(-1);
  return (
    <span {...dim.props}>
      <span class={styles.ability}>
        <RichText
          text={script.flow.action}
          values={{
            ability: ranges.map((range, index) => (
              <Fragment key={range.from}>
                {index > 0 && separator}
                <AbilityAt
                  range={range}
                  hasLevels={!isForAllLevels}
                  isDim={levels.length > 0 && !isDim && !isInRange(range)}
                />
              </Fragment>
            )),
            target: (
              <span class={targetColor(target)}>
                <Target target={target} />
              </span>
            ),
          }}
        />
        {dim.note}
      </span>
    </span>
  );
}

interface AbilityAtProps {
  range: LevelRange<string>;
  hasLevels: boolean;
  isDim: boolean;
}

function AbilityAt({
  range: {
    from,
    to,
    entries: [ability],
  },
  hasLevels,
  isDim,
}: AbilityAtProps) {
  const { language, messages } = usePage();
  const dim = useDim(isDim);
  const name = abilityName(messages, ability);
  return (
    <span {...dim.props}>
      <RichText
        text={hasLevels ? messages.script.flow.levels : '{ability}'}
        values={{
          ability: ability.includes(':') ? (
            <Special id={ability.split(':')[1]}>{name}</Special>
          ) : (
            <b class={ability === 'physical' ? styles.physical : ''}>{name}</b>
          ),
          levels: (
            <Numbers
              text={inSentence(language, rangeText(messages, from, to))}
            />
          ),
        }}
      />
      {dim.note}
    </span>
  );
}

function Action({ step }: { step: ActionStep }) {
  const messages = useMessages();
  const { effects, script } = messages;
  const { name = '', value = '' } = step;
  const isAbsorbed = step.do === 'element' && Number(value) < 0;
  const isPercentage = PERCENTAGES.includes(step.do);
  const values: Record<string, ComponentChildren> = {
    ...STAT_NAMES,
    value: /^give/.test(step.do) ? (
      <Special id={String(value)}>
        {valueName(messages, step.do, value)}
      </Special>
    ) : (
      <Numbers
        text={isPercentage ? `${Math.abs(Number(value))}%` : `${value}`}
      />
    ),
    name:
      step.do === 'stat' ? (
        <StatName stat={name as BaseStat} />
      ) : (
        (effects as Texts)[name]
      ),
    status: String(name) in script.statuses && (
      <StatusName status={String(name)} />
    ),
    counter: typeof name === 'number' && (
      <Counter target={{ variable: name }} />
    ),
  };
  if (step.do === 'endTurn')
    return <span class={styles.nothing}>{script.actions.endTurn}</span>;
  return (
    <RichText
      text={lookUp(script.actions, isAbsorbed ? 'absorb' : step.do)}
      values={values}
    />
  );
}
