import type { ComponentChildren } from 'preact';
import { type Formats, fill } from '@/i18n/format';
import type { Messages } from '@/i18n/messages';
import {
  BOARD_RULES,
  type Cause,
  countCards,
  isSpecial,
  modifierOf,
  type Owner,
  otherOwner,
  type PlayResult,
} from '@/logic/arena';
import { cardOf } from '@/logic/cards';
import { ALL_ELEMENTS, type Element } from '@/models/element';
import { ElementalStat } from '@/models/stat';
import { isClickOfDrag, startCardDrag } from '@/state/drag';
import { isCardHidden } from '@/state/store';
import styles from './arena-board.module.css';
import { useArena } from './arena-context';
import { CardFace, sideText } from './card-face';
import { EffectIcon } from './effect-icons';
import { useCardName } from './item-name';
import { useFormats, useMessages } from './messages-context';
import { PlayNumber } from './play-number';
import { PlayWords } from './play-words';

interface Props {
  /** The first buttons below the board. */
  children: ComponentChildren;
}

export function ArenaBoard({ children }: Props) {
  const { boardRules, cardPreview } = useArena();
  const { playerTexts } = useMessages();
  const activeRules = BOARD_RULES.filter((rule) =>
    boardRules.value.has(rule),
  ).map((rule) => playerTexts.rules[rule].name);
  const isPreview = cardPreview.value !== null || undefined;
  return (
    <div class={styles.arena}>
      <div class={styles.score} data-preview={isPreview}>
        <Score owner="player" />
        <p>{activeRules.join(' · ')}</p>
        <Score owner="rival" />
      </div>
      <BoardTable />
      <p aria-live="polite" class={styles.result}>
        <Result />
      </p>
      <Actions>{children}</Actions>
    </div>
  );
}

/** The mat with the nine cells. It takes the size of its container. */
export function BoardTable() {
  const { arenaTexts } = useMessages();
  const { board, boardRules, cardPreview, heldCard, isPlayMoving, shownPlay } =
    useArena();
  const hasWalls =
    boardRules.value.has('same') && boardRules.value.has('sameWall');
  const isPreview = cardPreview.value !== null || undefined;
  return (
    <div class={styles.space}>
      <div
        class={styles.table}
        data-preview={isPreview}
        data-moving={isPlayMoving.value || undefined}
        data-special={
          (shownPlay.value && isSpecial(shownPlay.value)) || undefined
        }
      >
        <ul
          class={styles.cells}
          data-walled={hasWalls || undefined}
          aria-label={arenaTexts.board}
          data-placing={heldCard.value ? true : undefined}
        >
          {board.value.map((_, cell) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a cell is its position.
            <li key={cell}>
              <BoardCell cell={cell} />
            </li>
          ))}
        </ul>
        {isPlayMoving.value && shownPlay.value && (
          <PlayWords play={shownPlay.value} />
        )}
      </div>
    </div>
  );
}

function Score({ owner }: { owner: Owner }) {
  const { arenaTexts } = useMessages();
  const { shownBoard } = useArena();
  return (
    <span data-owner={owner}>
      {arenaTexts.owners[owner]} <b>{countCards(shownBoard.value, owner)}</b>
    </span>
  );
}

const useCellName = () => {
  const { boardRules, goal, nextPlays, shownBoard } = useArena();
  const { arenaTexts, cardTexts, effects, itemTexts, solverTexts } =
    useMessages();
  const { formatSentences } = useFormats();
  const nameOf = useCardName();
  return (cell: number) => {
    const { card, element } = shownBoard.value[cell];
    const place = fill(arenaTexts.cell, {
      row: Math.floor(cell / 3) + 1,
      column: (cell % 3) + 1,
    });
    const parts = [place];
    if (element && boardRules.value.has('elemental'))
      parts.push(effects[element]);
    if (card) {
      const [top, left, right, bottom] = cardOf(card.id).values.map(sideText);
      parts.push(
        nameOf(card.id),
        arenaTexts.owners[card.owner],
        fill(cardTexts.values, { top, left, right, bottom }),
      );
    } else {
      parts.push(cell === goal ? arenaTexts.goal : arenaTexts.empty);
      const next = nextPlays.value.get(cell);
      if (next)
        parts.push(
          fill(solverTexts.playNumber, { number: next.number }),
          arenaTexts.owners[next.owner],
          isCardHidden(next.id) ? itemTexts.hidden.card : nameOf(next.id),
        );
    }
    return formatSentences(parts);
  };
};

function BoardCell({ cell }: { cell: number }) {
  const arena = useArena();
  const {
    board,
    boardRules,
    canPlace,
    cancelCard,
    cardTarget,
    goal,
    heldCard,
    hint,
    isDraggingCard,
    isMatch,
    nextPlays,
    placeCard,
    selectedCell,
    shownBoard,
    shownPlay,
  } = arena;
  const { arenaTexts } = useMessages();
  const nameOfCell = useCellName();
  const entry = shownBoard.value[cell];
  const { card, element } = entry;
  const isElemental = boardRules.value.has('elemental');
  // In a match, the user selects a cell only to set its element.
  const isFixed = goal !== undefined || (isMatch && !isElemental);
  const canMove = goal === undefined && !isMatch;
  const modifier = modifierOf(entry, boardRules.value);
  const play = shownPlay.value;
  const cause = play?.captures.get(cell);
  const turn = play?.turns.get(cell);
  const isNew = play?.cell === cell;
  const nextPlay = card ? undefined : nextPlays.value.get(cell);
  const setTarget = (target: number | null) => {
    if (heldCard.value && !isDraggingCard.value) cardTarget.value = target;
  };
  return (
    <button
      type="button"
      class={styles.cell}
      style={{
        '--x': cell % 3,
        '--y': Math.floor(cell / 3),
        '--step': turn?.step,
      }}
      data-target={cell}
      data-owner={card?.owner}
      data-goal={((cell === goal || cell === hint.value) && !card) || undefined}
      data-free={canPlace(cell) || undefined}
      data-new={isNew || undefined}
      data-captured={cause}
      data-side={turn?.side}
      data-match={play?.matches.has(cell) || undefined}
      data-walls={isNew ? play.walls.join(' ') || undefined : undefined}
      data-lifted={heldCard.value?.from === cell || undefined}
      aria-disabled={(isFixed && !canPlace(cell)) || undefined}
      aria-pressed={isFixed ? undefined : selectedCell.value === cell}
      onPointerDown={(event) =>
        startCardDrag(
          arena,
          event,
          canMove ? board.value[cell].card : undefined,
          cell,
        )
      }
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') setTarget(cell);
      }}
      onPointerLeave={() => setTarget(null)}
      onFocus={() => setTarget(cell)}
      onBlur={() => setTarget(null)}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (isClickOfDrag()) return;
        if (canPlace(cell)) placeCard(cell);
        else if (heldCard.value) cancelCard();
        else if (!isFixed)
          selectedCell.value = selectedCell.value === cell ? null : cell;
      }}
    >
      <span class="visually-hidden">{nameOfCell(cell)}</span>
      <span aria-hidden="true">
        {isElemental && element && (
          <span class={styles.element}>
            <EffectIcon effect={element} stat={ElementalStat.atk} />
          </span>
        )}
        {card && (
          <span class={styles.card}>
            <CardFace id={card.id} />
            {cause && <span class={styles.back} />}
          </span>
        )}
        {nextPlay && (
          <>
            <span
              class={styles.phantom}
              data-owner={nextPlay.owner}
              data-change={nextPlay.canChange || undefined}
            >
              <CardFace id={nextPlay.id} isHidden={isCardHidden(nextPlay.id)} />
            </span>
            <PlayNumber number={nextPlay.number} />
          </>
        )}
        {modifier !== 0 && (
          <b class={styles.modifier} data-sign={modifier}>
            {modifier > 0 ? '+1' : '−1'}
          </b>
        )}
        {cause && (
          <small class={styles.cause}>{arenaTexts.causes[cause]}</small>
        )}
      </span>
    </button>
  );
}

const CAUSES: Cause[] = ['same', 'plus', 'normal', 'combo'];

const resultText = (
  { arenaTexts }: Messages,
  { captures, board: cells, sum }: PlayResult,
  nameOf: (id: number) => string,
  { formatList }: Formats,
) => {
  if (!captures.size) return arenaTexts.noCapture;
  return CAUSES.flatMap((cause) => {
    const names = [...captures].flatMap(([cell, other]) => {
      const { card } = cells[cell];
      return other === cause && card ? nameOf(card.id) : [];
    });
    if (!names.length) return [];
    const total = cause === 'plus' ? ` (${sum})` : '';
    return `${arenaTexts.causes[cause]}${total}: ${formatList(names)}.`;
  }).join(' ');
};

function Result() {
  const { cardPreview, heldCard, shownPlay } = useArena();
  const messages = useMessages();
  const formats = useFormats();
  const { arenaTexts } = messages;
  const nameOf = useCardName();
  const play = shownPlay.value;
  if (heldCard.value && !cardPreview.value) return arenaTexts.selectCell;
  if (!play) return arenaTexts.help;
  const text = resultText(messages, play, nameOf, formats);
  return cardPreview.value ? <Preview>{text}</Preview> : text;
}

export function Preview({ children }: { children: string }) {
  const { arenaTexts } = useMessages();
  return (
    <>
      <b class={styles.preview}>{arenaTexts.preview}</b> <span>{children}</span>
    </>
  );
}

function Actions({ children }: Props) {
  const {
    board,
    boardRules,
    canUndo,
    changeOwner,
    clearBoard,
    removeCard,
    selectedCell,
    undo,
  } = useArena();
  const { arenaTexts } = useMessages();
  const cell = selectedCell.value;
  const card = cell === null ? undefined : board.value[cell].card;
  return (
    <div class={styles.actions}>
      {boardRules.value.has('elemental') && (
        <div class={styles.picker}>
          {cell === null ? (
            <p>{arenaTexts.selectElement}</p>
          ) : (
            <ElementPicker cell={cell} />
          )}
        </div>
      )}
      <div class={styles.buttons}>
        {children}
        {cell !== null && card && (
          <>
            <button
              type="button"
              class="button"
              onClick={() => changeOwner(cell)}
            >
              {arenaTexts.giveTo[otherOwner(card.owner)]}
            </button>
            <button
              type="button"
              class="button"
              onClick={() => removeCard(cell)}
            >
              {arenaTexts.remove}
            </button>
          </>
        )}
        <button
          type="button"
          class={`button button-icon ${styles.undo}`}
          disabled={!canUndo.value}
          onClick={undo}
        >
          {arenaTexts.undo}
        </button>
        <button
          type="button"
          class={`button ${styles.clear}`}
          disabled={board.value.every((entry) => !entry.card && !entry.element)}
          onClick={clearBoard}
        >
          {arenaTexts.clear}
        </button>
      </div>
    </div>
  );
}

export function ElementPicker({ cell }: { cell: number }) {
  const { board, setElement } = useArena();
  return (
    <ElementChoice
      value={board.value[cell].element}
      onChange={(element) => setElement(cell, element)}
    />
  );
}

interface ElementProps {
  /** Null: the element is not known. */
  value: Element | null | undefined;
  onChange: (element: Element | undefined) => void;
}

export function ElementChoice({ value, onChange }: ElementProps) {
  const { arenaTexts, cardTexts, effects } = useMessages();
  return (
    // biome-ignore lint/a11y/useSemanticElements: the group is not a part of a form.
    <div
      role="group"
      aria-label={arenaTexts.cellElement}
      class={styles.elements}
    >
      {[undefined, ...ALL_ELEMENTS].map((name) => {
        const label = name ? effects[name] : cardTexts.noElement;
        return (
          <button
            key={label}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={value === name}
            onClick={() => onChange(name)}
          >
            {name ? <EffectIcon effect={name} stat={ElementalStat.atk} /> : '–'}
          </button>
        );
      })}
    </div>
  );
}
