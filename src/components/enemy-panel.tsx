import { type ComponentChildren, Fragment } from 'preact';
import { useId, useLayoutEffect, useRef } from 'preact/hooks';
import { fill, rangeText } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import {
  columnValue,
  ENEMIES,
  ENEMY_STATS,
  type EnemyName,
  type LevelRange,
  levelRanges,
} from '@/logic/enemies';
import { relativeValue } from '@/logic/enemy-bars';
import type { GfName } from '@/logic/guardian-forces';
import { itemOf } from '@/logic/items';
import { type Effect, isSpell } from '@/logic/spells';
import type { Element } from '@/models/element';
import { BaseStat, ElementalStat, type Stat, StatusStat } from '@/models/stat';
import type { Status } from '@/models/status';
import {
  enemyDetail,
  enemyLevels,
  enemyLevelsForAnyParty,
  isEnemyHidden,
  layout,
} from '@/state/store';
import { GfLink } from './ability-name';
import { Bar } from './bar';
import { CardPicture } from './card-picture';
import styles from './detail-panel.module.css';
import { EffectIcon } from './effect-icons';
import { EnemyLabel } from './enemy-label';
import { EnemyLevel } from './enemy-level';
import { EnemyModel, NoEnemyModel } from './enemy-model';
import { EnemyPlacesList } from './enemy-places';
import { EnemyScript } from './enemy-script';
import { EnemyStory } from './enemy-story';
import { InfoTip } from './info-tip';
import { ItemIcon } from './item-icon';
import { CardName, ItemLink } from './item-name';
import { useFormats, useMessages, usePage } from './messages-context';

/** The details of the enemy that the user points at or touches. The phone shows them in a dialog. */
export function EnemyPanel() {
  const { ui } = useMessages();
  const enemy = enemyDetail.shown.value;
  if (layout.value === 'phone') return null;
  if (enemy) return <EnemyDetails enemy={enemy} />;
  return (
    <div role="status" class="empty">
      <p class="empty-title">{ui.noEnemySelected}</p>
      <p class="for-mouse">{ui.noEnemyHintMouse}</p>
      <p class="for-touch">{ui.noEnemyHintTouch}</p>
      <p>{ui.statsAtHighestLevel}</p>
    </div>
  );
}

export function EnemyDetails({ enemy }: { enemy: EnemyName }) {
  const { language, messages } = usePage();
  const { formatNumber } = useFormats();
  const { script, spells, stats, ui } = messages;
  const data = ENEMIES[enemy];
  const levels = enemyLevels(enemy);
  const allLevels = enemyLevelsForAnyParty(enemy);
  const level = Math.max(...levels);
  const hp = formatNumber(columnValue(enemy, BaseStat.hp, level));
  /** The level and the HP go next to the name. */
  const hasWideHeading = layout.value === 'computer';
  /** A card has the name of its enemy. */
  const isHidden = isEnemyHidden(enemy);
  const nameOfDraw = (name: string) =>
    isSpell(name) ? (
      <a class={styles.link} href={`${PATHS[language].spellList}#${name}`}>
        {spells[name]}
      </a>
    ) : (
      <GfLink name={name as GfName} />
    );
  const nameOfItem = ([item, smallest, largest]: [number, number, number]) => {
    const amount = smallest === largest ? smallest : `${smallest}–${largest}`;
    return (
      <span class={styles.item}>
        <ItemIcon name={itemOf(item).kind} />
        <span>
          <ItemLink id={item} /> ×{amount}
        </span>
      </span>
    );
  };
  const elements = Object.entries(data.elements) as [Element, number][];
  const weaknesses = elements.filter(([, damage]) => damage > 100);
  const resistances = elements
    .filter(([, damage]) => damage < 100)
    .map(([element, damage]): [Element, number] => [element, 100 - damage]);
  return (
    <div
      class={styles.details}
      data-long
      data-locked={enemyDetail.locked.value === enemy || undefined}
    >
      <div class={styles.overview}>
        <div class={styles.heading}>
          <h3 tabIndex={-1}>
            <EnemyLabel enemy={enemy} />
          </h3>
          {hasWideHeading && (
            <>
              <EnemyLevel enemy={enemy} />
              <p class={styles.hp}>
                <span>{stats[BaseStat.hp].short}</span> {hp}
              </p>
            </>
          )}
        </div>
        <ul class={styles.stats}>
          {!hasWideHeading && (
            <>
              <EnemyLevel enemy={enemy} isInStats />
              <li class={styles.stat}>
                <span>{stats[BaseStat.hp].short}</span>
                <span class={styles.value}>{hp}</span>
              </li>
            </>
          )}
          {ENEMY_STATS.filter((stat) => stat !== BaseStat.hp).map((stat) => (
            <li key={stat} class={styles.stat}>
              <span>{stats[stat].short}</span>
              <span class={styles.value}>
                {formatNumber(columnValue(enemy, stat, level))}
              </span>
              <Bar
                width={
                  relativeValue(stat, columnValue(enemy, stat, level)) * 100
                }
                class={styles.bar}
              />
            </li>
          ))}
        </ul>
        {!isHidden &&
          (data.hasModel ? <EnemyModel enemy={enemy} /> : <NoEnemyModel />)}
      </div>
      <section
        class={styles.scroller}
        data-scroll="y"
        aria-label={ui.enemyData}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls this area.
        tabIndex={0}
      >
        <div class={styles.groups}>
          <ElementGroups
            key={enemy}
            resistances={resistances}
            weaknesses={weaknesses}
          />
          <Group title={ui.statusResistance}>
            <Effects
              stat={StatusStat.def}
              percentages={Object.entries(data.statuses) as [Status, number][]}
              emptyText={ui.immuneToAll}
              hasBars
              width={130}
            />
          </Group>
          <Ranges
            title={ui.draw}
            allLevels={allLevels}
            levels={levels}
            ranges={levelRanges(enemy, data.draw, allLevels)}
            nameOf={nameOfDraw}
          />
          <Ranges
            title={ui.mug}
            allLevels={allLevels}
            levels={levels}
            ranges={levelRanges(enemy, data.mug, allLevels)}
            nameOf={nameOfItem}
          />
          <Ranges
            title={ui.drop}
            allLevels={allLevels}
            levels={levels}
            ranges={levelRanges(enemy, data.drop, allLevels)}
            nameOf={nameOfItem}
          />
          {data.cards.length > 0 && !isHidden && (
            <Group title={ui.cards}>
              <ul class={styles.cards}>
                {data.cards.map((card) => (
                  <li key={card}>
                    <CardPicture id={card} />
                    <CardName id={card} />
                  </li>
                ))}
              </ul>
            </Group>
          )}
          <Group title={ui.enemyStory} hint={ui.enemyStoryHint}>
            <EnemyStory enemy={enemy} />
          </Group>
          {!isHidden && (
            <Group title={ui.enemyPlaces} hint={ui.enemyPlacesHint}>
              <EnemyPlacesList key={enemy} enemy={enemy} />
            </Group>
          )}
          {!isHidden && (
            <Group title={script.title} hint={script.hint}>
              <EnemyScript
                key={enemy}
                enemy={enemy}
                allLevels={allLevels}
                levels={levels}
              />
            </Group>
          )}
        </div>
      </section>
    </div>
  );
}

type ElementPercentages = [Element, number][];

/** The possible numbers of columns of the two lists, with the fewest rows first. */
function columnOptions(resistances: number, weaknesses: number) {
  const options = [
    [1, 1],
    [1, 2],
    [2, 1],
    [2, 2],
  ].filter(
    ([left, right]) =>
      left <= Math.max(1, resistances) && right <= Math.max(1, weaknesses),
  );
  const rows = ([left, right]: number[]) =>
    Math.max(Math.ceil(resistances / left), Math.ceil(weaknesses / right));
  return options.sort((a, b) => rows(a) - rows(b));
}

interface ElementGroupsProps {
  resistances: ElementPercentages;
  weaknesses: ElementPercentages;
}

/** The two lists are next to each other if there is space for their texts. */
function ElementGroups({ resistances, weaknesses }: ElementGroupsProps) {
  const { ui } = useMessages();
  const groups = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = groups.current;
    if (!element) return;
    const options = columnOptions(resistances.length, weaknesses.length);
    const update = () => {
      // A dialog that is not open yet has no width.
      if (!element.clientWidth) return;
      element.dataset.inRow = '';
      const hasSpace = options.some(([left, right]) => {
        element.style.setProperty('--resistance-columns', String(left));
        element.style.setProperty('--weakness-columns', String(right));
        return element.scrollWidth <= element.clientWidth;
      });
      if (!hasSpace) delete element.dataset.inRow;
    };
    update();
    document.fonts?.ready.then(update);
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  });
  return (
    <div ref={groups} class={styles.elements}>
      <Group title={ui.elementalResistance} titleInRow={ui.resistanceInRow}>
        <Effects
          stat={ElementalStat.def}
          percentages={resistances}
          emptyText={ui.noElements}
          hasBars
          width={166}
        />
      </Group>
      <Group title={ui.elementalWeakness} titleInRow={ui.weaknessInRow}>
        <Effects
          stat={ElementalStat.def}
          percentages={weaknesses}
          emptyText={ui.noElements}
          width={130}
        />
      </Group>
    </div>
  );
}

interface GroupProps {
  title: string;
  /** The visible title next to another group, when the two titles share a word. */
  titleInRow?: string;
  /** The text of an icon next to the title. */
  hint?: string;
  children: ComponentChildren;
}

function Group({ title, titleInRow, hint, children }: GroupProps) {
  const { ui } = useMessages();
  const id = useId();
  const heading = (
    <h4 class={styles.sectionTitle}>
      {titleInRow ? (
        <>
          <span class={styles.fullTitle}>{title}</span>
          <span aria-hidden="true" class={styles.titleInRow}>
            {titleInRow}
          </span>
        </>
      ) : (
        title
      )}
    </h4>
  );
  return (
    <div class={styles.group}>
      {hint ? (
        <div class={styles.titleLine}>
          {heading}
          <InfoTip
            id={id}
            label={fill(ui.moreInformationAbout, { title })}
            text={hint}
            class={styles.info}
          />
        </div>
      ) : (
        heading
      )}
      {children}
    </div>
  );
}

interface EffectsProps {
  stat: Stat;
  percentages: [Effect, number][];
  emptyText: string;
  /** The percentages are resistances, and not damage. */
  hasBars?: boolean;
  /** The smallest width of a column, in pixels. */
  width: number;
}

function Effects({
  stat,
  percentages,
  emptyText,
  hasBars,
  width,
}: EffectsProps) {
  const { effects, ui } = useMessages();
  if (!percentages.length) return <p>{emptyText}</p>;
  const textOf = (percentage: number) => {
    if (hasBars && percentage > 100) return `${ui.absorb} ${percentage - 100}%`;
    return hasBars && percentage === 100 ? ui.immune : `${percentage}%`;
  };
  const stateOf = (percentage: number) => {
    if (!hasBars || percentage < 100) return undefined;
    return percentage > 100 ? 'absorb' : 'immune';
  };
  return (
    <ul class={styles.effects} style={{ '--effect-width': `${width}px` }}>
      {percentages.map(([effect, percentage]) => (
        <li key={effect} data-state={stateOf(percentage)}>
          <EffectIcon effect={effect} stat={stat} />
          <span class={styles.effectName}>{effects[effect]}</span>
          <span class={styles.percentage}>{textOf(percentage)}</span>
          {hasBars && (
            <Bar
              width={Math.min(100, percentage)}
              extra={Math.min(100, Math.max(0, percentage - 100))}
              class={styles.bar}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

interface RangesProps<T> {
  title: string;
  /** All the levels of the enemy. */
  allLevels: number[];
  /** The levels that the enemy can have with the present party. */
  levels: number[];
  ranges: LevelRange<T>[];
  nameOf: (entry: T) => ComponentChildren;
}

/** The last digits of all the ranges are in line, and the "+" of an open range comes after them. */
function RangeText({ text }: { text: string }) {
  const [, word, numbers, plus] = /^(.*) ([^ +]+)(\+?)$/.exec(text) ?? [];
  return (
    <span class={styles.range}>
      {word} <span class={styles.numbers}>{numbers}</span>
      <span class={styles.plus}>{plus}</span>
    </span>
  );
}

/** The entries for each range of levels. One range for all the levels does not show them. */
function Ranges<T>({
  title,
  allLevels,
  levels,
  ranges,
  nameOf,
}: RangesProps<T>) {
  const messages = useMessages();
  const { separator } = useFormats();
  if (!ranges.length) return null;
  const isForAllLevels =
    ranges.length === 1 &&
    ranges[0].from === allLevels[0] &&
    ranges[0].to === allLevels.at(-1);
  const isInRange = ({ from, to }: LevelRange<T>) =>
    levels.some((level) => level >= from && level <= to);
  return (
    <Group title={title}>
      <ul class={styles.ranges}>
        {ranges.map((range) => {
          const { from, to, entries } = range;
          const isDim = !isInRange(range);
          return (
            <li
              key={from}
              class={isDim ? styles.unreachable : undefined}
              title={isDim ? messages.ui.outOfRange : undefined}
            >
              {!isForAllLevels && (
                <RangeText text={rangeText(messages, from, to)} />
              )}
              <span>
                {entries.map((entry, index) => (
                  <Fragment key={String(entry)}>
                    {index > 0 && separator}
                    {nameOf(entry)}
                  </Fragment>
                ))}
                {isDim && (
                  <span class="visually-hidden">
                    {' '}
                    ({messages.ui.outOfRange})
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </Group>
  );
}
