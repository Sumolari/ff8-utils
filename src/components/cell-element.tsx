import { ElementPicker } from './arena-board';
import { useArena } from './arena-context';
import { useMessages } from './messages-context';
import styles from './solver-page.module.css';

/** With the rule Elemental, the user sets the element of the selected cell. */
export function CellElement() {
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
