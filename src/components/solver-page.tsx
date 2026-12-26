import { useEffect } from 'preact/hooks';
import { addToHand, match, startSolver } from '@/state/solver';
import { BoardTable, ElementPicker } from './arena-board';
import { ArenaCards } from './arena-cards';
import { ArenaContext, useArena, useCardCancel } from './arena-context';
import { CardGhost } from './arena-ghost';
import { OwnerPicker } from './arena-owner';
import { RulesDialog } from './arena-rules';
import { useMessages } from './messages-context';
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
    },
    [],
  );
  return (
    <ArenaContext.Provider value={match}>
      <main class={styles.page} data-arena>
        <Window title={arenaTexts.cards} class={styles.cards}>
          <OwnerPicker />
          <ArenaCards onSelect={(id) => addToHand(match.nextOwner.value, id)} />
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
    </ArenaContext.Provider>
  );
}

function CellElement() {
  const { arenaTexts } = useMessages();
  const { boardRules, selectedCell } = useArena();
  const cell = selectedCell.value;
  if (!boardRules.value.has('elemental')) return null;
  return (
    <div class={styles.element}>
      {cell === null ? (
        <p>{arenaTexts.selectElement}</p>
      ) : (
        <ElementPicker cell={cell} />
      )}
    </div>
  );
}
