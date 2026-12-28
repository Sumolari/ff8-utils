import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { OWNERS, type Owner } from '@/logic/arena';
import { CARDS } from '@/logic/cards';
import {
  certainTurn,
  isPossible,
  type SeenMatch,
  seenFrom,
} from '@/logic/match-import';
import type { Corners, FoundMatch } from '@/logic/match-picture';
import { ElementalStat } from '@/models/stat';
import { importMatch } from '@/state/solver';
import { isCardHidden } from '@/state/store';
import { CardFace } from './card-face';
import { useCloseDialog } from './dialog';
import { DialogActions, DialogBody } from './dialog-window';
import { EffectIcon } from './effect-icons';
import { useCardName } from './item-name';
import styles from './match-review.module.css';
import { useFormats, useMessages } from './messages-context';
import { PictureCorners } from './picture-corners';

const HAND_SIZE = 5;
/** Below this score, the user must look at the card. */
const SURE = 0.62;

/** A place of the match. The card is null if it is face down, and undefined if there is no card. */
interface Place {
  card?: number | null;
  owner: Owner;
  isUnsure?: boolean;
}
type PlaceName = `cell-${number}` | `${Owner}-${number}`;
export interface Review {
  places: Record<PlaceName, Place>;
  cells: SeenMatch['cells'];
  turn: Owner;
}

const CELLS = Array.from({ length: 9 }, (_, i): PlaceName => `cell-${i}`);
const slotsOf = (owner: Owner) =>
  Array.from({ length: HAND_SIZE }, (_, i): PlaceName => `${owner}-${i}`);

export const reviewOf = (found: FoundMatch): Review => {
  const places: Review['places'] = {};
  for (const [index, { card }] of found.cells.entries())
    places[CELLS[index]] = {
      card: card?.id,
      owner: card?.owner ?? 'player',
      isUnsure: card && card.score < SURE,
    };
  for (const owner of OWNERS) {
    const slots = slotsOf(owner).reverse();
    for (const [index, slot] of slots.entries()) {
      const card = found.hands[owner][index];
      places[slot] = {
        card: card === null ? null : card?.id,
        owner,
        isUnsure: Boolean(card && card.score < SURE),
      };
    }
  }
  const { cells, turn } = seenFrom(found);
  return { places, cells, turn: turn ?? 'player' };
};

const seenOf = ({ places, cells, turn }: Review): SeenMatch => {
  const handOf = (owner: Owner) =>
    slotsOf(owner).flatMap((slot) => {
      const { card } = places[slot];
      return card === undefined ? [] : [card];
    });
  return {
    cells: cells.map(({ element, mark }, index) => {
      const { card, owner } = places[CELLS[index]];
      return typeof card === 'number'
        ? { card: { id: card, owner }, mark }
        : { element };
    }),
    hands: { player: handOf('player'), rival: handOf('rival') },
    turn,
  };
};

interface Props {
  address: string;
  board: Corners;
  review: Review;
  onChange: (review: Review) => void;
  onAdjust: () => void;
}

/** The match that the site read, which the user can correct before the import. */
export function MatchReview({
  address,
  board,
  review,
  onChange,
  onAdjust,
}: Props) {
  const { importTexts } = useMessages();
  const close = useCloseDialog();
  const [selected, setSelected] = useState<PlaceName | null>(null);
  const seen = seenOf(review);
  const canImport = isPossible(seen);
  const turn = certainTurn(seen) ?? review.turn;
  const buttonOf = (name: PlaceName) => (
    <PlaceButton
      key={name}
      name={name}
      review={review}
      isSelected={selected === name}
      onSelect={() => setSelected(selected === name ? null : name)}
    />
  );
  return (
    <>
      <DialogBody class={styles.body}>
        <PictureCorners address={address} board={board} />
        <p>{importTexts.review}</p>
        <div class={styles.table}>
          <Hand owner="rival">{slotsOf('rival').map(buttonOf)}</Hand>
          <div class={styles.board}>{CELLS.map(buttonOf)}</div>
          <Hand owner="player">{slotsOf('player').map(buttonOf)}</Hand>
        </div>
        {selected && (
          <PlaceEditor
            key={selected}
            name={selected}
            place={review.places[selected]}
            onChange={(place) =>
              onChange({
                ...review,
                places: { ...review.places, [selected]: place },
              })
            }
          />
        )}
        <OwnerChoice
          label={importTexts.turn}
          value={turn}
          isDisabled={certainTurn(seen) !== undefined}
          onChange={(owner) => onChange({ ...review, turn: owner })}
        />
        <p class={canImport ? styles.note : styles.warning} role="status">
          {canImport ? importTexts.replaces : importTexts.impossible}
        </p>
      </DialogBody>
      <DialogActions>
        <button type="button" class="button" onClick={onAdjust}>
          {importTexts.adjust}
        </button>
        <button
          type="button"
          class="button button-main"
          disabled={!canImport}
          onClick={() => {
            importMatch(seen);
            close();
          }}
        >
          {importTexts.submit}
        </button>
      </DialogActions>
    </>
  );
}

interface HandProps {
  owner: Owner;
  children: ComponentChildren;
}

function Hand({ owner, children }: HandProps) {
  const { arenaTexts } = useMessages();
  return (
    <section class={styles.hand} aria-label={arenaTexts.cardsOf[owner]}>
      <h3 data-owner={owner}>{arenaTexts.owners[owner]}</h3>
      {children}
    </section>
  );
}

interface PlaceProps {
  name: PlaceName;
  review: Review;
  isSelected: boolean;
  onSelect: () => void;
}

function PlaceButton({ name, review, isSelected, onSelect }: PlaceProps) {
  const { arenaTexts, importTexts, effects, solverTexts } = useMessages();
  const { formatSentences } = useFormats();
  const nameOf = useCardName();
  const { card, owner, isUnsure } = review.places[name];
  const [kind, index] = name.split('-');
  const isCell = kind === 'cell';
  const { element, mark } = isCell ? review.cells[Number(index)] : {};
  const describe = () => {
    if (card === null) return importTexts.faceDown;
    return card === undefined ? importTexts.noCard : nameOf(card);
  };
  const label = formatSentences([
    fill(isCell ? importTexts.cell : solverTexts.slot, {
      number: Number(index) + 1,
    }),
    describe(),
    ...(isCell && typeof card === 'number' ? [arenaTexts.owners[owner]] : []),
    ...(card === undefined && element ? [effects[element]] : []),
    ...(isUnsure ? [importTexts.unsure] : []),
  ]);
  return (
    <button
      type="button"
      class={styles.place}
      data-place={name}
      data-owner={owner}
      data-empty={card === undefined || undefined}
      data-unsure={isUnsure || undefined}
      aria-pressed={isSelected}
      onClick={onSelect}
    >
      <span class="visually-hidden">{label}</span>
      {card === null && <span class={styles.back} aria-hidden="true" />}
      {typeof card === 'number' && <CardFace id={card} />}
      {typeof card === 'number' && mark && (
        <span class={styles.mark} aria-hidden="true">
          {mark > 0 ? '+1' : '−1'}
        </span>
      )}
      {card === undefined && element && (
        <EffectIcon effect={element} stat={ElementalStat.atk} />
      )}
    </button>
  );
}

const NONE = 'none';
const FACE_DOWN = 'back';

interface EditorProps {
  name: PlaceName;
  place: Place;
  onChange: (place: Place) => void;
}

function PlaceEditor({ name, place, onChange }: EditorProps) {
  const { arenaTexts, importTexts } = useMessages();
  const nameOf = useCardName();
  const id = useId();
  const { card, owner } = place;
  const isCell = name.startsWith('cell');
  // The names that are still a secret are not in the list, but the picture can show them.
  const cards = CARDS.filter(
    (entry) => entry.id === card || !isCardHidden(entry.id),
  )
    .map((entry) => ({ id: entry.id, text: nameOf(entry.id) }))
    .sort((a, b) => a.text.localeCompare(b.text));
  const valueOfCard = () => {
    if (card === undefined) return NONE;
    return card === null ? FACE_DOWN : String(card);
  };
  const cardFrom = (value: string) => {
    if (value === NONE) return undefined;
    return value === FACE_DOWN ? null : Number(value);
  };
  return (
    <div class={styles.editor}>
      <label for={id}>{importTexts.card}</label>
      <select
        id={id}
        value={valueOfCard()}
        onChange={({ currentTarget }) =>
          onChange({ owner, card: cardFrom(currentTarget.value) })
        }
      >
        <option value={NONE}>{importTexts.noCard}</option>
        {name.startsWith('rival') && (
          <option value={FACE_DOWN}>{importTexts.faceDown}</option>
        )}
        {cards.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.text}
          </option>
        ))}
      </select>
      {isCell && typeof card === 'number' && (
        <OwnerChoice
          label={arenaTexts.owner}
          value={owner}
          onChange={(next) => onChange({ card, owner: next })}
        />
      )}
    </div>
  );
}

interface ChoiceProps {
  label: string;
  value: Owner;
  isDisabled?: boolean;
  onChange: (owner: Owner) => void;
}

function OwnerChoice({ label, value, isDisabled, onChange }: ChoiceProps) {
  const { arenaTexts } = useMessages();
  return (
    // biome-ignore lint/a11y/useSemanticElements: the group is not a part of a form.
    <div role="group" aria-label={label} class={styles.owners}>
      <span aria-hidden="true">{label}</span>
      {OWNERS.map((owner) => (
        <button
          key={owner}
          type="button"
          class="button"
          data-owner={owner}
          aria-pressed={value === owner}
          disabled={isDisabled}
          onClick={() => onChange(owner)}
        >
          {arenaTexts.owners[owner]}
        </button>
      ))}
    </div>
  );
}
