import { OWNERS } from '@/logic/arena';
import { PLAYERS, playerOf } from '@/logic/card-players';
import { byArea, zoneOf } from '@/logic/zones';
import { hasStarted, rivalPlayer, selectPlayer, starter } from '@/state/solver';
import { isPlayerHidden } from '@/state/store';
import { RulesButton } from './arena-rules';
import { PlayerPicture } from './giver-picture';
import { useMessages } from './messages-context';
import { LevelBoxes, usePlayerTexts } from './player-name';
import styles from './solver-page.module.css';

export function SolverSetup() {
  const { solverTexts } = useMessages();
  const number = rivalPlayer.value;
  const player = number === null ? null : playerOf(number);
  return (
    <div class={styles.setup}>
      <PlayerSelect />
      {player && (
        <div class={styles.player}>
          <PlayerPicture player={player} isHidden={isPlayerHidden(player)} />
          <LevelBoxes levels={player.levels} />
        </div>
      )}
      {/* biome-ignore lint/a11y/useSemanticElements: the group is not a part of a form. */}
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
      <RulesButton />
    </div>
  );
}

function PlayerSelect() {
  const { areas, playerTexts, solverTexts } = useMessages();
  const { titleOf } = usePlayerTexts();
  return (
    <label class={styles.select}>
      {solverTexts.player}
      <select
        value={rivalPlayer.value ?? ''}
        onChange={({ currentTarget: { value } }) =>
          selectPlayer(value ? Number(value) : null)
        }
      >
        <option value="">{solverTexts.anyPlayer}</option>
        {byArea(PLAYERS, ({ zone }) => zoneOf(zone).area).map(
          ({ area, entries }) => (
            <optgroup key={area} label={areas[area]}>
              {entries.map((player) => (
                <option key={player.number} value={player.number}>
                  {isPlayerHidden(player)
                    ? playerTexts.hidden
                    : titleOf(player)}
                </option>
              ))}
            </optgroup>
          ),
        )}
      </select>
    </label>
  );
}
