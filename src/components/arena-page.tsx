import { useEffect } from 'preact/hooks';
import { ArenaBoard } from './arena-board';
import { ArenaCards } from './arena-cards';
import { useArena, useCardCancel } from './arena-context';
import { CardGhost } from './arena-ghost';
import { OwnerPicker } from './arena-owner';
import styles from './arena-page.module.css';
import { RulesButton, RulesDialog } from './arena-rules';
import { useMessages } from './messages-context';
import { Window } from './window';

export function ArenaPage() {
  const { arenaTexts } = useMessages();
  const arena = useArena();
  useCardCancel(arena);
  useEffect(
    () => () => {
      arena.isPlayMoving.value = false;
      arena.rulesOpen.value = false;
    },
    [arena],
  );
  return (
    <>
      <main class={styles.page} data-arena>
        <Window title={arenaTexts.board} class={styles.board}>
          <ArenaBoard>
            <RulesButton />
          </ArenaBoard>
        </Window>
        <Window title={arenaTexts.cards} class={styles.cards}>
          <OwnerPicker />
          <ArenaCards />
        </Window>
        <CardGhost />
      </main>
      <RulesDialog />
    </>
  );
}
