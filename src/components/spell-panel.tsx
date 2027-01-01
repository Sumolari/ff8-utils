import { useId, useRef } from 'preact/hooks';
import { effectText, fill, slotShortName } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import {
  ALL_ENEMIES,
  type DrawSource,
  drawSources,
  type EnemyName,
  isPresent,
  laterEnemies,
} from '@/logic/enemies';
import { slotOfSpell, statOfSpell } from '@/logic/junctions';
import { barWidths } from '@/logic/spell-bars';
import { effectNames, hasEffect, isPercentage, powerOf } from '@/logic/spells';
import { RANKING } from '@/logic/spells.build';
import type { SpellName } from '@/models/spell';
import {
  ALL_BASE_STATS,
  ALL_STATS,
  ElementalStat,
  type Stat,
  StatusStat,
} from '@/models/stat';
import {
  isObtainable,
  isVisible,
  junctions,
  revealEnemy,
  revealedEnemies,
  showSpoilers,
  situation,
  spellDetail,
  storyQuestionOpen,
} from '@/state/store';
import { Bar } from './bar';
import { BuilderAction, DetailActions } from './detail-actions';
import styles from './detail-panel.module.css';
import { EffectIcon } from './effect-icons';
import { EncounterIcon } from './encounter-icon';
import { HiddenEnemy } from './enemy-label';
import { EnemyThumbnail } from './enemy-thumbnail';
import { InfoTip } from './info-tip';
import { useFormats, useMessages, usePage } from './messages-context';
import { SourceTitle } from './source-title';
import { SpellPoints } from './spell-points';
import { SpellRefinements } from './spell-refinements';
import { useAlphabetical } from './use-alphabetical';
import { useLinkedSource } from './use-linked-source';

/** The details of the spell that the user points at or touches. */
export function SpellPanel() {
  const { ui } = useMessages();
  const spell = spellDetail.shown.value;
  const isWaiting = storyQuestionOpen.value;
  if (spell && !isWaiting) return <SpellDetails spell={spell} />;
  return (
    <div role="status" class="empty">
      <p class="empty-title">{ui.noSpellSelected}</p>
      <p class="for-mouse">
        {isWaiting ? ui.questionFirst : ui.noSpellHintMouse}
      </p>
      <p class="for-touch">{ui.noSpellHintTouch}</p>
    </div>
  );
}

export function SpellDetails({ spell }: { spell: SpellName }) {
  const messages = useMessages();
  const { spells, ui } = messages;
  const slot = slotOfSpell(junctions.value, spell);
  const ref = useLinkedSource<HTMLElement>(spell);
  return (
    <div
      class={styles.details}
      data-long
      data-spell
      data-locked={spellDetail.locked.value === spell || undefined}
    >
      <div class={styles.heading}>
        <h3 tabIndex={-1}>{spells[spell]}</h3>
        <span class={styles.where}>
          {slot
            ? fill(ui.junctionedTo, { slot: slotShortName(messages, slot) })
            : ui.notJunctioned}
        </span>
      </div>
      <section
        ref={ref}
        class={styles.scroller}
        data-scroll="y"
        aria-label={ui.spellSources}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls this area.
        tabIndex={0}
      >
        <div class={styles.content}>
          <ul class={styles.stats}>
            {ALL_BASE_STATS.map((stat) => (
              <StatValue key={stat} spell={spell} stat={stat} />
            ))}
          </ul>
          <div class={styles.groups}>
            {ALL_STATS.filter(
              (stat) => isPercentage(stat) && hasEffect(spell, stat),
            ).map((stat) => (
              <StatEffects key={stat} spell={spell} stat={stat} />
            ))}
          </div>
          <DrawSources spell={spell} />
          <SpellPoints key={spell} spell={spell} />
          <SpellRefinements spell={spell} />
        </div>
      </section>
      <DetailActions>
        <BuilderAction spell={spell} />
      </DetailActions>
    </div>
  );
}

/** The elements or statuses that the spell gives to a stat, and their percentage. */
function StatEffects({ spell, stat }: { spell: SpellName; stat: Stat }) {
  const messages = useMessages();
  const { effects, stats } = messages;
  const names = effectNames(spell, stat);
  const power = powerOf(spell, stat);
  const { width, extra } = barWidths(spell, stat);
  const isImmune = stat === StatusStat.def && power >= 100;
  const isAbsorbed = stat === ElementalStat.def && power > 100;
  return (
    <div class={styles.group} data-wide={names.length > 2 || undefined}>
      <div
        class={styles.groupName}
        data-state={isImmune ? 'immune' : isAbsorbed ? 'absorb' : undefined}
      >
        <span class={styles.sectionTitle}>{stats[stat].full}</span>
        <span
          class={styles.percentage}
          data-junctioned={
            statOfSpell(junctions.value, spell) === stat || undefined
          }
        >
          {effectText(messages, stat, power)}
        </span>
        <Bar width={width} extra={isAbsorbed ? extra : 0} class={styles.bar} />
      </div>
      <ul class={styles.effects}>
        {names.map((effect) => (
          <li key={effect}>
            <EffectIcon effect={effect} stat={stat} />
            {effects[effect]}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The enemies that have the spell. The levels of the party and the story divide them into lists. */
function DrawSources({ spell }: { spell: SpellName }) {
  const { enemies, ui } = useMessages();
  const names = useAlphabetical(ALL_ENEMIES, enemies);
  const sources = drawSources(spell, situation.value).sort(
    (a, b) => names.indexOf(a.enemy) - names.indexOf(b.enemy),
  );
  const present = sources.filter(({ enemy }) =>
    isPresent(enemy, situation.value),
  );
  const past = sources.filter((source) => !present.includes(source));
  const near = present.filter(({ isInRange }) => isInRange);
  const far = present.filter(({ isInRange }) => !isInRange);
  const later = drawSources(
    spell,
    { ...situation.value, story: Infinity },
    laterEnemies(situation.value),
  );
  return (
    <div class={styles.drawSources}>
      <SourceTitle icon="enemy" title={ui.drawFrom} count={near.length} />
      {!present.length && <p>{ui.noDrawSource}</p>}
      <SourceList sources={near} />
      {far.length > 0 && (
        <div class={styles.far}>
          <h5>{ui.outOfRange}</h5>
          <SourceList sources={far} />
        </div>
      )}
      {past.length > 0 && (
        <div class={styles.past}>
          <h5>{ui.earlierInStory}</h5>
          <SourceList sources={past} />
        </div>
      )}
      {later.length > 0 && (
        <div class={styles.later}>
          <h5>{ui.laterInStory}</h5>
          <SourceList sources={later} isLater />
        </div>
      )}
    </div>
  );
}

interface SourceListProps {
  sources: DrawSource[];
  /** Without spoilers, the names are hidden until the user shows them, and these enemies have no link, so the list does not tell which of the known enemies come back. */
  isLater?: boolean;
}

function SourceList({ sources, isLater }: SourceListProps) {
  const { language, messages } = usePage();
  const { ui } = messages;
  const { formatList } = useFormats();
  const id = useId();
  const revealed = useRef<EnemyName | null>(null);
  if (!sources.length) return null;
  return (
    <ul class={styles.sources}>
      {sources.map(({ enemy, ranges }, index) => {
        const isRedacted =
          isLater && !showSpoilers.value && !revealedEnemies.value.has(enemy);
        const levels = (
          <span class={styles.range}>
            ({ui.levelShort}{' '}
            {formatList(
              ranges.map(({ from, to }) =>
                from === to ? from : `${from}–${to}`,
              ),
            )}
            )
          </span>
        );
        return (
          <li key={enemy}>
            <EncounterIcon enemy={enemy} />
            {isRedacted ? (
              <InfoTip
                id={`${id}-${index}`}
                text={ui.revealEnemy}
                class={styles.source}
                onSelect={() => {
                  revealed.current = enemy;
                  revealEnemy(enemy);
                }}
              >
                <span>
                  <HiddenEnemy number={index + 1} /> {levels}
                </span>
              </InfoTip>
            ) : (
              <a
                // The link replaces the button that had the focus.
                ref={(link) => {
                  if (!link || revealed.current !== enemy) return;
                  revealed.current = null;
                  link.focus();
                }}
                class={styles.source}
                href={`${PATHS[language].enemyList}#${enemy}`}
              >
                <EnemyThumbnail enemy={enemy} />
                <span>
                  <span class={styles.link}>{messages.enemies[enemy]}</span>{' '}
                  {levels}
                </span>
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function StatValue({ spell, stat }: { spell: SpellName; stat: Stat }) {
  const { stats } = useMessages();
  const { formatValue } = useFormats();
  const isJunctioned = statOfSpell(junctions.value, spell) === stat;
  const rank =
    RANKING[stat]
      .filter((other) => isVisible(other) && isObtainable(other))
      .indexOf(spell) + 1;
  return (
    <li class={styles.stat} data-junctioned={isJunctioned || undefined}>
      <span>{stats[stat].short}</span>
      <span
        class={styles.rank}
        data-best={(rank > 0 && rank <= 3) || undefined}
      >
        {rank > 0 && `#${rank}`}
      </span>
      <span class={styles.value}>{formatValue(spell, stat)}</span>
      <Bar {...barWidths(spell, stat)} class={styles.bar} />
    </li>
  );
}
