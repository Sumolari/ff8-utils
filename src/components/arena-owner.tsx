import { OWNERS } from '@/logic/arena';
import { useArena } from './arena-context';
import styles from './arena-page.module.css';
import { useMessages } from './messages-context';

export function OwnerPicker() {
  const { arenaTexts } = useMessages();
  const { heldCard, nextOwner } = useArena();
  return (
    // biome-ignore lint/a11y/useSemanticElements: the group is not a part of a form.
    <div role="group" aria-label={arenaTexts.owner} class={styles.owners}>
      {OWNERS.map((owner) => (
        <button
          key={owner}
          type="button"
          data-owner={owner}
          aria-pressed={nextOwner.value === owner}
          onClick={() => {
            nextOwner.value = owner;
            if (heldCard.value?.from === null)
              heldCard.value = { ...heldCard.value, owner };
          }}
        >
          {arenaTexts.cardsOf[owner]}
        </button>
      ))}
    </div>
  );
}
