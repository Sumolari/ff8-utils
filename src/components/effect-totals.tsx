import { totalEffect } from '@/logic/junctions';
import { groupOfStat, slotsOfStat } from '@/logic/slots';
import { ALL_SPELLS, type Effect, effectsOf } from '@/logic/spells';
import { ALL_ELEMENTS } from '@/models/element';
import { ElementalStat, type Stat, StatusStat } from '@/models/stat';
import { ALL_STATUS } from '@/models/status';
import { junctions, nextJunctions } from '@/state/store';
import { Bar } from './bar';
import { EffectIcon } from './effect-icons';
import styles from './effect-totals.module.css';
import { useMessages } from './messages-context';

const effectsOfStat = (stat: Stat): readonly Effect[] =>
  groupOfStat(stat) === 'elements'
    ? ALL_ELEMENTS
    : ALL_STATUS.filter(
        (status) =>
          stat === StatusStat.def ||
          ALL_SPELLS.some((spell) => effectsOf(spell, stat)[status]),
      );

const stateOf = (stat: Stat, total: number, previous: number) => {
  if (stat === ElementalStat.def && total > 100) return 'absorb';
  if (total !== previous) return total > previous ? 'up' : 'down';
  if (total >= 100) return stat === StatusStat.def ? 'immune' : 'full';
  return total > 0 ? 'some' : 'none';
};

/** The sum of the junctions of a stat, for each element or status. */
export function EffectTotals({ stat }: { stat: Stat }) {
  const { effects, ui } = useMessages();
  const slots = slotsOfStat(stat);
  return (
    <ul class={styles.totals}>
      {effectsOfStat(stat).map((effect) => {
        const total = totalEffect(nextJunctions.value, slots, effect);
        const state = stateOf(
          stat,
          total,
          totalEffect(junctions.value, slots, effect),
        );
        const text =
          state === 'absorb'
            ? `${ui.absorb} ${total - 100}%`
            : stat === StatusStat.def && total >= 100
              ? ui.immune
              : `${total}%`;
        return (
          <li key={effect} class={styles.total} data-state={state}>
            <span class={styles.name}>
              <EffectIcon effect={effect} stat={stat} />
              {effects[effect]}
            </span>
            <span>{text}</span>
            <Bar
              class={styles.bar}
              width={Math.min(100, total)}
              extra={state === 'absorb' ? Math.min(100, total - 100) : 0}
            />
          </li>
        );
      })}
    </ul>
  );
}
