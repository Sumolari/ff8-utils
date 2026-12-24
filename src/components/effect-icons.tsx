import { groupOfStat } from '@/logic/slots';
import {
  type Effect,
  effectNames,
  iconColumns,
  MAX_GRID_ICONS,
} from '@/logic/spells';
import type { SpellName } from '@/models/spell';
import type { Stat } from '@/models/stat';
import type { BattleStatus, Status } from '@/models/status';
import styles from './effect-icons.module.css';
import { useMessages } from './messages-context';

/** Without a label, the icon is only decoration: there is a text with its name near it. */
export function EffectIcon({
  effect,
  stat,
  label,
}: {
  effect: Effect;
  stat: Stat;
  label?: string;
}) {
  const attributes = {
    class: styles.icon,
    'data-effect': effect,
    'data-round': groupOfStat(stat) === 'status' || undefined,
  };
  return label ? (
    <span role="img" aria-label={label} {...attributes} />
  ) : (
    <span aria-hidden="true" {...attributes} />
  );
}

export function StatusIcon({ status }: { status: Status | BattleStatus }) {
  return (
    <span
      aria-hidden="true"
      class={styles.icon}
      data-effect={status}
      data-round
    />
  );
}

interface Props {
  spell: SpellName;
  stat: Stat;
  /**
   * - grid: 6 icons at most, in rows of 3.
   * - row: 3 icons at most.
   * - slot, best: as a row, with fewer icons on small screens.
   * - single: 1 icon at most.
   */
  variant: 'grid' | 'row' | 'slot' | 'best' | 'single';
}

const LIMITS = { grid: MAX_GRID_ICONS, row: 3, slot: 3, best: 3, single: 1 };

/** The icons of the elements or statuses, or their number if there are too many. */
export function EffectIcons({ spell, stat, variant }: Props) {
  const { effects } = useMessages();
  const names = effectNames(spell, stat);
  if (names.length === 0) return null;
  return (
    <span
      class={styles.effects}
      data-variant={variant}
      data-count={names.length}
    >
      {names.length <= LIMITS[variant] && (
        <span
          class={styles.icons}
          style={
            variant === 'grid'
              ? { '--columns': iconColumns(names.length) }
              : undefined
          }
        >
          {names.map((effect) => (
            <EffectIcon
              key={effect}
              effect={effect}
              stat={stat}
              label={effects[effect]}
            />
          ))}
        </span>
      )}
      {names.length > 1 && <span class={styles.count}>×{names.length}</span>}
    </span>
  );
}
