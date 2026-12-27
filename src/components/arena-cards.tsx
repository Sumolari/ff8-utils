import { useSignal } from '@preact/signals';
import { fill } from '@/i18n/format';
import { CARD_LEVELS, kindOfLevel } from '@/logic/cards';
import { normalize } from '@/logic/search';
import { isClickOfDrag, startCardDrag } from '@/state/drag';
import { isCardHidden, revealSecret } from '@/state/store';
import { useArena } from './arena-context';
import styles from './arena-page.module.css';
import { Album, AlbumGroup, CardTile } from './card-album';
import { useCardName } from './item-name';
import { useMessages } from './messages-context';
import tableStyles from './places-table.module.css';

interface ListProps {
  /** What a click does with a card. Without it, the user holds the card. */
  onSelect?: (id: number) => void;
  /** The user cannot take the other cards. Without it, all the cards are available. */
  canTake?: (id: number) => boolean;
  /** These cards are dark, but the user can take them. */
  isDim?: (id: number) => boolean;
}

/** The user takes the cards from this list. A card of the board that goes back to it leaves the board. */
export function ArenaCards({ canTake, isDim, onSelect }: ListProps) {
  const { nextOwner } = useArena();
  const { arenaTexts, cardTexts } = useMessages();
  const nameOf = useCardName();
  const query = useSignal('');
  const text = normalize(query.value.trim());
  const levels = CARD_LEVELS.map(
    ([level, cards]) =>
      [
        level,
        cards.filter(
          ({ id }) =>
            !text ||
            (!isCardHidden(id) && normalize(nameOf(id)).includes(text)),
        ),
      ] as const,
  ).filter(([, cards]) => cards.length);
  return (
    <>
      <input
        type="search"
        class={styles.search}
        aria-label={arenaTexts.search}
        placeholder={arenaTexts.search}
        value={query.value}
        onInput={({ currentTarget }) => {
          query.value = currentTarget.value;
        }}
      />
      <div class={styles.list}>
        <div
          class={`${tableStyles.scroller} ${styles.strip}`}
          data-scroll="y"
          data-owner={nextOwner.value}
        >
          <Album>
            {levels.map(([level, cards]) => (
              <AlbumGroup
                key={level}
                title={fill(cardTexts.level, { level })}
                note={cardTexts.groups[kindOfLevel(level)]}
              >
                {cards.map(({ id }) => (
                  <CardEntry
                    key={id}
                    id={id}
                    canTake={canTake}
                    isDim={isDim}
                    onSelect={onSelect}
                  />
                ))}
              </AlbumGroup>
            ))}
          </Album>
          {!levels.length && <p class={styles.none}>{arenaTexts.noCards}</p>}
        </div>
        <RemovalArea />
      </div>
    </>
  );
}

/** It covers the list while the user holds a card of the board. */
export function RemovalArea() {
  const { arenaTexts } = useMessages();
  const { cardTarget, heldCard } = useArena();
  const { from = null, slot } = heldCard.value ?? {};
  if (from === null && !slot) return null;
  return (
    <div
      data-target="out"
      data-over={cardTarget.value === 'out' || undefined}
      class={styles.out}
    >
      {arenaTexts.dropToRemove}
    </div>
  );
}

export function CardEntry({
  id,
  canTake,
  isDim,
  onSelect,
}: ListProps & { id: number }) {
  const arena = useArena();
  const { heldCard, holdCard, nextOwner } = arena;
  const owner = nextOwner.value;
  const isHidden = isCardHidden(id);
  const isTaken = !isHidden && canTake?.(id) === false;
  const held = heldCard.value;
  const isHeld = held?.id === id && held.from === null && !held.slot;
  return (
    <li>
      <button
        type="button"
        data-card={id}
        data-selected={isHeld || undefined}
        data-dim={isDim?.(id) || undefined}
        aria-disabled={isTaken || undefined}
        aria-pressed={isHidden || onSelect ? undefined : isHeld}
        onPointerDown={(event) =>
          startCardDrag(
            arena,
            event,
            isHidden || isTaken ? undefined : { id, owner },
            null,
          )
        }
        onContextMenu={(event) => event.preventDefault()}
        onClick={() => {
          if (isClickOfDrag() || isTaken) return;
          if (isHidden) revealSecret('card', id);
          else if (onSelect) onSelect(id);
          else holdCard({ id, owner, from: null });
        }}
      >
        <CardTile id={id} isHidden={isHidden} />
      </button>
    </li>
  );
}
