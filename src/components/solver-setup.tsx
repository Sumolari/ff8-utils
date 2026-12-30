import { OWNERS } from '@/logic/arena';
import { playerOf } from '@/logic/card-players';
import {
  hasStarted,
  isOpen,
  playerPickerOpen,
  rivalPlayer,
  starter,
} from '@/state/solver';
import { RulesButton } from './arena-rules';
import ruleStyles from './arena-rules.module.css';
import { ImportButton } from './match-import';
import { useMessages } from './messages-context';
import { PlayerSummary } from './player-picker';
import styles from './solver-page.module.css';

export function SolverSetup() {
  return (
    <div class={styles.setup}>
      <PlayerSelect />
      <StarterSelect />
      <RulesButton />
      <ImportButton />
    </div>
  );
}

export function OpenSwitch({ hasHint }: { hasHint?: boolean }) {
  const { name, hint } = useMessages().playerTexts.rules.open;
  return (
    <li>
      <label class={ruleStyles.switch}>
        <input
          type="checkbox"
          aria-describedby={hasHint ? 'rule-open' : undefined}
          checked={isOpen.value}
          onChange={({ currentTarget }) => {
            isOpen.value = currentTarget.checked;
          }}
        />
        {name}
      </label>
      {hasHint && <p id="rule-open">{hint}</p>}
    </li>
  );
}

export function StarterSelect() {
  const { solverTexts } = useMessages();
  return (
    /* biome-ignore lint/a11y/useSemanticElements: the group is not a part of a form. */
    <div role="group" aria-label={solverTexts.starter} class={styles.starter}>
      {OWNERS.map((owner) => (
        <button
          key={owner}
          type="button"
          aria-pressed={starter.value === owner}
          disabled={hasStarted.value}
          onClick={() => {
            starter.value = owner;
          }}
        >
          {solverTexts.starts[owner]}
        </button>
      ))}
    </div>
  );
}

/** The selected player. It opens the list of players. */
export function PlayerSelect() {
  const { solverTexts } = useMessages();
  const number = rivalPlayer.value;
  return (
    <div class={styles.select}>
      <span aria-hidden="true">{solverTexts.player}</span>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          playerPickerOpen.value = true;
        }}
      >
        <span class="visually-hidden">{solverTexts.player} </span>
        <span class={styles.selected}>
          <PlayerSummary player={number === null ? null : playerOf(number)} />
        </span>
      </button>
    </div>
  );
}
