import { useArena } from './arena-context';
import styles from './arena-ghost.module.css';
import { CardFace } from './card-face';

/** The card that follows the pointer. */
export function CardGhost() {
  const { cardPreview, heldCard, isDraggingCard } = useArena();
  const card = heldCard.value;
  return (
    <div
      data-ghost
      aria-hidden="true"
      class={styles.ghost}
      data-owner={card?.owner}
      data-visible={
        (card && isDraggingCard.value && !cardPreview.value) || undefined
      }
    >
      {card && <CardFace id={card.id} />}
    </div>
  );
}
