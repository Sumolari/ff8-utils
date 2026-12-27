import { useEffect } from 'preact/hooks';
import {
  addToHand,
  canAdd,
  isOutOfDeck,
  match,
  playerPickerOpen,
  startSolver,
} from '@/state/solver';
import { BoardTable, ElementPicker } from './arena-board';
import { ArenaCards } from './arena-cards';
import { ArenaContext, useArena, useCardCancel } from './arena-context';
import { CardGhost } from './arena-ghost';
import { OwnerPicker } from './arena-owner';
import { RulesDialog } from './arena-rules';
import { useMessages } from './messages-context';
import { PlayerPicker } from './player-picker';
import { SolverActions, SolverHand } from './solver-hand';
import styles from './solver-page.module.css';
import { SolverSetup } from './solver-setup';
import { SolverSolution } from './solver-solution';
import { Window } from './window';

export function SolverPage() {
  const { arenaTexts, solverTexts } = useMessages();
  useCardCancel(match);
  useEffect(() => startSolver(), []);
  useEffect(
    () => () => {
      match.isPlayMoving.value = false;
      match.rulesOpen.value = false;
      playerPickerOpen.value = false;
    },
    [],
  );
  return (
    <ArenaContext.Provider value={match}>
      <main class={styles.page} data-arena>
        <Window title={arenaTexts.cards} class={styles.cards}>
          <OwnerPicker />
          <ArenaCards
            canTake={(id) => canAdd(id)}
            isDim={isOutOfDeck}
            onSelect={(id) => addToHand(match.nextOwner.value, id)}
          />
        </Window>
        <Window title={solverTexts.match} class={styles.match}>
          <SolverSetup />
          <div class={styles.table}>
            <SolverHand owner="rival" />
            <BoardTable />
            <SolverHand owner="player" />
          </div>
          <CellElement />
          <SolverActions />
        </Window>
        <Window title={solverTexts.solution} class={styles.solution}>
          <SolverSolution />
        </Window>
        <CardGhost />
      </main>
      <RulesDialog />
      <PlayerPicker />
    </ArenaContext.Provider>
  );
}

function CellElement() {
  const { arenaTexts, solverTexts } = useMessages();
  const { boardRules, clearElements, hasElements, selectedCell } = useArena();
  const cell = selectedCell.value;
  if (!boardRules.value.has('elemental')) return null;
  return (
    <div class={styles.element}>
      {cell === null ? (
        <p>{arenaTexts.selectElement}</p>
      ) : (
        <ElementPicker cell={cell} />
      )}
      <button
        type="button"
        class="button"
        disabled={!hasElements.value}
        onClick={clearElements}
      >
        {solverTexts.clearElements}
      </button>
    </div>
  );
}
