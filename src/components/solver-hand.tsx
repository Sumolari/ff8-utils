import { fill } from '@/i18n/format';
import type { Owner } from '@/logic/arena';
import { cardOf } from '@/logic/cards';
import { isClickOfDrag, startCardDrag } from '@/state/drag';
import {
  canEmptyHand,
  emptyHand,
  emptyHands,
  hands,
  hasStarted,
  playedSlots,
  playNumberOf,
  putCard,
  removeFromHand,
  slotName,
  slotOfPlay,
  solution,
  turn,
  wantedSlot,
} from '@/state/solver';
import { isCardHidden } from '@/state/store';
import { useArena } from './arena-context';
import { CardFace, sideText } from './card-face';
import { useCardName } from './item-name';
import { useFormats, useMessages } from './messages-context';
import { PlayNumber } from './play-number';
import styles from './solver-page.module.css';

interface HandProps {
  owner: Owner;
  /** What a click on an empty place does. Without it, the next card of the list goes to this hand. */
  onEmpty?: () => void;
}

/** The five cards of a player, at the side of the board. */
export function SolverHand({ owner, onEmpty }: HandProps) {
  const { arenaTexts } = useMessages();
  return (
    <section
      aria-label={arenaTexts.cardsOf[owner]}
      class={styles.hand}
      data-owner={owner}
      data-turn={turn.value === owner || undefined}
    >
      <h3>{arenaTexts.owners[owner]}</h3>
      <ul>
        {hands.value[owner].map((id, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a place of the hand is its position.
          <li key={index}>
            <HandSlot owner={owner} index={index} id={id} onEmpty={onEmpty} />
          </li>
        ))}
      </ul>
    </section>
  );
}

interface SlotProps extends HandProps {
  index: number;
  id: number | null;
}

function HandSlot({ owner, index, id, onEmpty }: SlotProps) {
  const arena = useArena();
  const { cancelCard, cardTarget, heldCard, holdCard, nextOwner } = arena;
  const { cardTexts, itemTexts, solverTexts } = useMessages();
  const { formatSentences } = useFormats();
  const nameOf = useCardName();
  const slot = slotName(owner, index);
  const isPlayed = playedSlots.value[owner][index];
  const isHeld = heldCard.value?.slot === slot;
  const best = solution.value?.ways[0]?.move;
  const isBest = owner === 'player' && best && slotOfPlay(best.card) === index;
  const playNumber = playNumberOf(owner, index);
  const isWanted = owner === 'rival' && wantedSlot.value === index;
  const isHidden = id !== null && isCardHidden(id);
  const card = id === null || isPlayed ? undefined : { id, owner };
  const describe = () => {
    if (id === null) return solverTexts.emptySlot[owner];
    if (isHidden) return itemTexts.hidden.card;
    const [top, left, right, bottom] = cardOf(id).values.map(sideText);
    const values = fill(cardTexts.values, { top, left, right, bottom });
    return formatSentences([nameOf(id), values]);
  };
  const name = formatSentences([
    fill(solverTexts.slot, { number: index + 1 }),
    describe(),
    ...(isPlayed ? [solverTexts.played] : []),
    ...(isWanted ? [solverTexts.goal.cardToWin] : []),
    ...(playNumber
      ? [fill(solverTexts.playNumber, { number: playNumber })]
      : []),
  ]);
  return (
    <button
      type="button"
      class={styles.slot}
      data-target={slot}
      data-owner={owner}
      data-empty={id === null || undefined}
      data-played={isPlayed || undefined}
      data-best={isBest || undefined}
      data-wanted={isWanted || undefined}
      data-over={cardTarget.value === slot || undefined}
      data-lifted={isHeld || undefined}
      aria-pressed={card ? isHeld : undefined}
      disabled={isPlayed}
      onPointerDown={(event) => startCardDrag(arena, event, card, null, slot)}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (isClickOfDrag()) return;
        const held = heldCard.value;
        if (held && !isHeld) {
          putCard(held.id, slot, held.slot);
          cancelCard();
        } else if (card) holdCard({ ...card, from: null, slot });
        else if (onEmpty) onEmpty();
        else nextOwner.value = owner;
      }}
    >
      <span class="visually-hidden">{name}</span>
      {id === null ? (
        <span aria-hidden="true">{owner === 'rival' ? '?' : index + 1}</span>
      ) : (
        <CardFace id={id} isHidden={isHidden} />
      )}
      {playNumber && <PlayNumber number={playNumber} />}
    </button>
  );
}

/** Removes the held card from its hand. */
export function RemoveButton() {
  const { solverTexts } = useMessages();
  const { cancelCard, heldCard } = useArena();
  const slot = heldCard.value?.slot;
  if (!slot) return null;
  return (
    <button
      type="button"
      class="button"
      onClick={() => {
        removeFromHand(slot);
        cancelCard();
      }}
    >
      {solverTexts.remove}
    </button>
  );
}

export function SolverActions() {
  const { arenaTexts, solverTexts } = useMessages();
  const { boardRules, canUndo, clearCards, clearElements, hasElements, undo } =
    useArena();
  // Without the rule, the board does not show its elements.
  const showsElements = boardRules.value.has('elemental') && hasElements.value;
  return (
    <div class={styles.actions}>
      <RemoveButton />
      <button
        type="button"
        class="button"
        disabled={!canUndo.value}
        onClick={undo}
      >
        {arenaTexts.undo}
      </button>
      <button
        type="button"
        class="button"
        disabled={!hasStarted.value}
        onClick={clearCards}
      >
        {solverTexts.newMatch}
      </button>
      <button
        type="button"
        class="button"
        disabled={!showsElements}
        onClick={clearElements}
      >
        {solverTexts.clearElements}
      </button>
      <button
        type="button"
        class="button"
        disabled={!canEmptyHand('rival')}
        onClick={() => emptyHand('rival')}
      >
        {solverTexts.emptyRivalHand}
      </button>
      <button
        type="button"
        class="button"
        disabled={Object.values(hands.value).every((hand) =>
          hand.every((id) => id === null),
        )}
        onClick={emptyHands}
      >
        {solverTexts.emptyHands}
      </button>
    </div>
  );
}
