import { useEffect } from 'preact/hooks';
import {
  addToHand,
  canAdd,
  importOpen,
  isOutOfDeck,
  match,
  playerPickerOpen,
  startSolver,
} from '@/state/solver';
import { isStatic, layout } from '@/state/store';
import { BoardTable } from './arena-board';
import { ArenaCards } from './arena-cards';
import { ArenaContext, useCardCancel } from './arena-context';
import { CardGhost } from './arena-ghost';
import { OwnerPicker } from './arena-owner';
import { RulesDialog } from './arena-rules';
import { CellElement } from './cell-element';
import { ImportDialog } from './match-import';
import { useMessages } from './messages-context';
import { PlayerPicker } from './player-picker';
import { SolverActions, SolverHand } from './solver-hand';
import styles from './solver-page.module.css';
import { OpenSwitch, SolverSetup } from './solver-setup';
import { SolverSolution } from './solver-solution';
import { SolverWizard } from './solver-wizard';
import { Window } from './window';

export function SolverPage() {
  useCardCancel(match);
  useEffect(() => startSolver(), []);
  useEffect(
    () => () => {
      match.isPlayMoving.value = false;
      match.rulesOpen.value = false;
      playerPickerOpen.value = false;
      importOpen.value = false;
    },
    [],
  );
  const isPhone = layout.value === 'phone';
  return (
    <ArenaContext.Provider value={match}>
      <main class={styles.main} data-arena>
        {(isStatic.value || !isPhone) && <Windows />}
        {(isStatic.value || isPhone) && <SolverWizard />}
        <CardGhost />
      </main>
      <RulesDialog>
        <OpenSwitch hasHint />
      </RulesDialog>
      <PlayerPicker />
      <ImportDialog />
    </ArenaContext.Provider>
  );
}

function Windows() {
  const { arenaTexts, solverTexts } = useMessages();
  return (
    <div class={styles.page}>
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
    </div>
  );
}
