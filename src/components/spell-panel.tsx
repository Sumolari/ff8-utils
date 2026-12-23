import { fill, slotShortName } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { slotOfSpell, statOfSpell } from '@/logic/junctions';
import {
  barWidths,
  effectNames,
  formatValue,
  hasEffect,
  isPercentage,
  RANKING,
} from '@/logic/spells';
import type { SpellName } from '@/models/spell';
import { ALL_BASE_STATS, ALL_STATS, type Stat } from '@/models/stat';
import {
  detailSpell,
  isVisible,
  junctions,
  lockedSpell,
  unlockDetail,
} from '@/state/store';
import { Bar } from './bar';
import { EffectIcon } from './effect-icons';
import { useMessages, usePage } from './messages-context';
import styles from './spell-panel.module.css';

/** The details of the spell that the user points at or touches. */
export function SpellPanel() {
  const { ui } = useMessages();
  const spell = detailSpell.value;
  if (spell) return <SpellDetails spell={spell} />;
  return (
    <div role="status" class="empty">
      <p class="empty-title">{ui.noSpellSelected}</p>
      <p class="for-mouse">{ui.noSpellHintMouse}</p>
      <p class="for-touch">{ui.noSpellHintTouch}</p>
    </div>
  );
}

export function SpellDetails({ spell }: { spell: SpellName }) {
  const { language, messages } = usePage();
  const { effects, spells, stats, ui } = messages;
  const slot = slotOfSpell(junctions.value, spell);
  return (
    <div class={styles.details}>
      <div class={styles.heading}>
        <h3>{spells[spell]}</h3>
        <span class={styles.where}>
          {slot
            ? fill(ui.junctionedTo, { slot: slotShortName(messages, slot) })
            : ui.notJunctioned}
        </span>
      </div>
      <ul class={styles.stats}>
        {ALL_BASE_STATS.map((stat) => (
          <StatValue key={stat} spell={spell} stat={stat} />
        ))}
      </ul>
      <div class={styles.groups}>
        {ALL_STATS.filter(
          (stat) => isPercentage(stat) && hasEffect(spell, stat),
        ).map((stat) => {
          const names = effectNames(spell, stat);
          return (
            <div
              key={stat}
              class={styles.group}
              data-wide={names.length > 2 || undefined}
            >
              <div class={styles.groupName}>
                <span>{stats[stat].full}</span>
                <span
                  class={styles.percentage}
                  data-junctioned={
                    statOfSpell(junctions.value, spell) === stat || undefined
                  }
                >
                  {formatValue(spell, stat)}
                </span>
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
        })}
      </div>
      <div class={styles.actions}>
        <a
          class="button button-main"
          href={`${PATHS[language].builder}#${spell}`}
        >
          {ui.useInBuilder}
        </a>
        {lockedSpell.value === spell && (
          <button
            type="button"
            class={`button ${styles.unlock}`}
            onClick={({ currentTarget }) => {
              // The button goes away, and the keyboard focus must not go with it.
              currentTarget.parentElement?.querySelector('a')?.focus();
              unlockDetail();
            }}
          >
            {ui.unlock}
          </button>
        )}
      </div>
    </div>
  );
}

function StatValue({ spell, stat }: { spell: SpellName; stat: Stat }) {
  const { stats } = useMessages();
  const isJunctioned = statOfSpell(junctions.value, spell) === stat;
  const rank = RANKING[stat].filter(isVisible).indexOf(spell) + 1;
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
