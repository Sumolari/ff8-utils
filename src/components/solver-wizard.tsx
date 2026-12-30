import { useSignal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { BOARD_RULES, OWNERS, type Owner } from '@/logic/arena';
import {
  addToHand,
  canAdd,
  canEmptyHand,
  canPlay,
  emptyHand,
  goToStep,
  hands,
  hasFailed,
  hasStarted,
  isOutOfDeck,
  isUnpredictable,
  match,
  playWay,
  rematch,
  rivalListOpen,
  rivalPlayer,
  SOLVER_STEPS,
  type SolverStep,
  slotOfPlay,
  solution,
  solverStep,
  tradeRule,
  turn,
  undoRematch,
  winner,
} from '@/state/solver';
import { isCardHidden } from '@/state/store';
import { BoardTable } from './arena-board';
import { ArenaCards } from './arena-cards';
import { RuleNotes, RuleSwitch } from './arena-rules';
import { CardFace } from './card-face';
import { CellElement } from './cell-element';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import { useCardName } from './item-name';
import { ImportButton } from './match-import';
import { useMessages } from './messages-context';
import { GoalText, TradeSelect, WantedCard } from './solver-goal';
import { RemoveButton, SolverHand } from './solver-hand';
import { OpenSwitch, PlayerSelect, StarterSelect } from './solver-setup';
import {
  SolutionDetails,
  Summary,
  useResultTexts,
  useWayShare,
} from './solver-solution';
import styles from './solver-wizard.module.css';

const VIEWS: Record<SolverStep, () => ComponentChildren> = {
  rules: RulesStep,
  cards: CardsStep,
  opponent: OpponentStep,
  play: PlayStep,
};

const useStepNames = (): Record<SolverStep, string> => {
  const { arenaTexts, solverTexts } = useMessages();
  return {
    rules: arenaTexts.rules,
    cards: arenaTexts.cards,
    opponent: arenaTexts.owners.rival,
    play: solverTexts.phone.play,
  };
};

/** A new view gets the focus, and its top is visible also after a long list. */
const useFocusOnChange = (view: string) => {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(view);
  useEffect(() => {
    if (last.current === view) return;
    last.current = view;
    const section = ref.current?.querySelector('section');
    section?.focus({ preventScroll: true });
    if (section && section.getBoundingClientRect().top < 0)
      section.scrollIntoView();
  }, [view]);
  return ref;
};

/** The match solver on a phone. The steps have the order in which the game shows the data. */
export function SolverWizard() {
  const { solverTexts } = useMessages();
  const names = useStepNames();
  const step = solverStep.value;
  const View = VIEWS[step];
  const ref = useFocusOnChange(`${step} ${rivalListOpen.value}`);
  return (
    <div ref={ref} class={styles.wizard}>
      <nav aria-label={solverTexts.phone.steps} class={styles.steps}>
        {SOLVER_STEPS.map((name, index) => (
          <button
            key={name}
            type="button"
            aria-current={name === step ? 'step' : undefined}
            onClick={() => goToStep(name)}
          >
            <span>{index + 1}</span> {names[name]}
          </button>
        ))}
      </nav>
      <View key={step} />
    </div>
  );
}

interface ViewProps {
  title: string;
  /** The steps already show the title, so it is only for screen readers. */
  isTitleVisible?: boolean;
  /** The buttons stay at the bottom of the screen. */
  footer: ComponentChildren;
  children: ComponentChildren;
}

function StepView({ title, isTitleVisible, footer, children }: ViewProps) {
  const id = useId();
  return (
    <section tabIndex={-1} aria-labelledby={id} class={styles.view}>
      <div class={styles.content}>
        <h2 id={id} class={isTitleVisible ? undefined : 'visually-hidden'}>
          {title}
        </h2>
        {children}
      </div>
      <div class={styles.footer}>{footer}</div>
    </section>
  );
}

function StepButton({ to, isMain }: { to: SolverStep; isMain?: boolean }) {
  const { solverTexts, ui } = useMessages();
  const names = useStepNames();
  const text =
    to === 'play'
      ? solverTexts.phone.begin
      : fill(solverTexts.phone.next, { step: names[to] });
  return (
    <button
      type="button"
      class={`button ${isMain ? styles.primary : ''}`}
      onClick={() => goToStep(to)}
    >
      {isMain ? text : ui.back}
    </button>
  );
}

function RulesStep() {
  const { arenaTexts, solverTexts } = useMessages();
  const canUndo = undoRematch.value !== null;
  const hasCards = Object.values(hands.value).some((hand) =>
    hand.some((id) => id !== null),
  );
  return (
    <StepView
      title={arenaTexts.rules}
      footer={
        <div class={styles.buttons}>
          {canUndo && (
            <button
              type="button"
              class="button"
              onClick={() => undoRematch.value?.()}
            >
              {arenaTexts.undo}
            </button>
          )}
          <StepButton to="cards" isMain />
        </div>
      }
    >
      <PlayerSelect />
      <div class={styles.rules}>
        <span aria-hidden="true">{arenaTexts.rules}</span>
        <ul aria-label={arenaTexts.rules}>
          <OpenSwitch />
          {BOARD_RULES.map((rule) => (
            <RuleSwitch key={rule} rule={rule} />
          ))}
        </ul>
        <RuleNotes />
      </div>
      <TradeSelect />
      {tradeRule.value === 'diff' && <GoalText />}
      <div class={styles.picture}>
        {hasCards && OWNERS.map((owner) => <Cards key={owner} owner={owner} />)}
        <p>
          {canUndo ? solverTexts.phone.newPicture : solverTexts.phone.picture}
        </p>
        <ImportButton />
      </div>
    </StepView>
  );
}

/** The cards of a hand, without the actions. */
function Cards({ owner }: { owner: Owner }) {
  const { arenaTexts, itemTexts, solverTexts } = useMessages();
  const nameOf = useCardName();
  const textOf = (id: number | null) => {
    if (id === null) return solverTexts.emptySlot[owner];
    return isCardHidden(id) ? itemTexts.hidden.card : nameOf(id);
  };
  return (
    <div class={styles.cards} data-owner={owner}>
      <span aria-hidden="true">{arenaTexts.owners[owner]}</span>
      <ul aria-label={arenaTexts.cardsOf[owner]}>
        {hands.value[owner].map((id, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a place of the hand is its position.
          <li key={index} data-empty={id === null || undefined}>
            <span class="visually-hidden">{textOf(id)}</span>
            {id === null ? (
              <span aria-hidden="true">?</span>
            ) : (
              <CardFace id={id} isHidden={isCardHidden(id)} isSmall />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CardsStep() {
  const { arenaTexts } = useMessages();
  return (
    <StepView
      title={arenaTexts.cards}
      footer={<HandFooter owner="player" back="rules" next="opponent" />}
    >
      <OrderNote />
      <HandCards owner="player" />
    </StepView>
  );
}

function OpponentStep() {
  const { arenaTexts, solverTexts } = useMessages();
  return (
    <StepView
      title={arenaTexts.owners.rival}
      footer={
        <HandFooter owner="rival" back="cards" next="play">
          <StarterSelect />
        </HandFooter>
      }
    >
      <p>{solverTexts.phone.rivalHand}</p>
      <OrderNote />
      {tradeRule.value === 'direct' && (
        <>
          <WantedCard />
          <GoalText />
        </>
      )}
      <HandCards owner="rival" />
    </StepView>
  );
}

/** With equal plays, a player of the game makes the one of its first card. */
function OrderNote() {
  const { solverTexts } = useMessages();
  if (rivalPlayer.value === null) return null;
  return <p class={styles.note}>{solverTexts.phone.order}</p>;
}

function HandCards({ owner }: { owner: Owner }) {
  return (
    <ArenaCards
      isInPage
      canTake={(id) => canAdd(id)}
      isDim={isOutOfDeck}
      onSelect={(id) => addToHand(owner, id)}
    />
  );
}

interface HandFooterProps {
  owner: Owner;
  back: SolverStep;
  next: SolverStep;
  children?: ComponentChildren;
}

function HandFooter({ owner, back, next, children }: HandFooterProps) {
  const { arenaTexts, solverTexts } = useMessages();
  const { empty } = solverTexts.phone;
  return (
    <>
      <SolverHand owner={owner} />
      {children}
      <div class={styles.buttons}>
        {match.heldCard.value?.slot ? (
          <RemoveButton />
        ) : (
          <>
            <StepButton to={back} />
            <button
              type="button"
              class="button"
              aria-label={`${empty}: ${arenaTexts.cardsOf[owner]}`}
              disabled={!canEmptyHand(owner)}
              onClick={() => emptyHand(owner)}
            >
              {empty}
            </button>
          </>
        )}
        <StepButton to={next} isMain />
      </div>
    </>
  );
}

const openRivalList = () => {
  rivalListOpen.value = true;
};
const closeRivalList = () => {
  rivalListOpen.value = false;
};

function PlayStep() {
  const areDetailsOpen = useSignal(false);
  const { solverTexts } = useMessages();
  if (rivalListOpen.value) return <RivalCards />;
  return (
    <>
      <StepView
        key="board"
        title={solverTexts.phone.play}
        footer={
          <PlayFooter
            onDetails={() => {
              areDetailsOpen.value = true;
            }}
          />
        }
      >
        <SolverHand
          owner="rival"
          onEmpty={() =>
            turn.value === 'rival' ? openRivalList() : goToStep('opponent')
          }
        />
        <div class={styles.board}>
          <BoardTable />
        </div>
        <SolverHand owner="player" onEmpty={() => goToStep('cards')} />
        {tradeRule.value === 'direct' && !winner.value && (
          <div class={styles.wanted}>
            <WantedCard />
          </div>
        )}
        {match.selectedCell.value === null && <CellElement />}
        <MatchTools />
      </StepView>
      <DialogWindow
        open={areDetailsOpen}
        title={solverTexts.solution}
        class={styles.details}
      >
        <DialogBody>
          <div class={styles.solution}>
            <SolutionDetails
              onPlay={() => {
                areDetailsOpen.value = false;
              }}
            />
          </div>
        </DialogBody>
        <DialogActions />
      </DialogWindow>
    </>
  );
}

/** The user selects the card that the opponent plays, and then its cell. */
function RivalCards() {
  const { solverTexts } = useMessages();
  const { phone } = solverTexts;
  return (
    <StepView
      key="cards"
      title={phone.rivalCard}
      isTitleVisible
      footer={
        <div class={styles.buttons}>
          <button
            type="button"
            class={`button ${styles.wide}`}
            onClick={closeRivalList}
          >
            {phone.toBoard}
          </button>
        </div>
      }
    >
      <ArenaCards
        isInPage
        canTake={(id) => canPlay({ id, owner: 'rival' })}
        isDim={isOutOfDeck}
        onSelect={(id) => {
          match.holdCard({ id, owner: 'rival', from: null });
          closeRivalList();
        }}
      />
    </StepView>
  );
}

function MatchTools() {
  const { solverTexts } = useMessages();
  const { boardRules, clearElements, hasElements, nextPlays } = match;
  const plays = [...nextPlays.value.values()];
  const noteOf = () => {
    if (!plays.length) return null;
    return isUnpredictable.value || plays.some(({ canChange }) => canChange)
      ? solverTexts.phone.canChange
      : solverTexts.phone.order;
  };
  return (
    <div class={styles.tools}>
      <p>
        {isUnpredictable.value && `${solverTexts.unpredictable} `}
        {noteOf()}
      </p>
      {boardRules.value.has('elemental') && hasElements.value && (
        <button type="button" class="button" onClick={clearElements}>
          {solverTexts.clearElements}
        </button>
      )}
      {hasStarted.value && !winner.value && <RematchButton />}
    </div>
  );
}

function RematchButton({ isMain }: { isMain?: boolean }) {
  const { solverTexts } = useMessages();
  return (
    <button
      type="button"
      class={`button ${isMain ? styles.primary : ''}`}
      onClick={rematch}
    >
      {solverTexts.phone.rematch}
    </button>
  );
}

interface PlayFooterProps {
  onDetails: () => void;
}

function PlayFooter({ onDetails }: PlayFooterProps) {
  const { arenaTexts, solverTexts } = useMessages();
  const { cancelCard, canUndo, heldCard, isDraggingCard, undo } = match;
  const { phone } = solverTexts;
  const result = solution.value;
  const isRivalTurn = turn.value === 'rival';
  const needsHand = !winner.value && hands.value.player.includes(null);
  const held = isDraggingCard.value ? null : heldCard.value;
  const best = result?.isRough ? undefined : result?.ways[0];
  const main = () => {
    if (winner.value) return <RematchButton isMain />;
    if (needsHand) return <StepButton to="cards" isMain />;
    if (isRivalTurn)
      return (
        hands.value.rival.includes(null) && (
          <button
            type="button"
            class={`button ${styles.primary}`}
            onClick={openRivalList}
          >
            {phone.rivalCard}
          </button>
        )
      );
    return (
      <button
        type="button"
        class={`button ${styles.primary}`}
        disabled={!best}
        onClick={() => best && playWay(best.move)}
      >
        {solverTexts.play}
      </button>
    );
  };
  if (held)
    return (
      <>
        <div class={styles.status} role="status">
          <CardStatus id={held.id} owner={held.owner}>
            {phone.selectCell}
          </CardStatus>
        </div>
        <div class={styles.buttons}>
          <button
            type="button"
            class={`button ${styles.wide}`}
            onClick={() => {
              cancelCard();
              if (held.owner === 'rival' && !held.slot) openRivalList();
            }}
          >
            {phone.choose}
          </button>
        </div>
      </>
    );
  const count = (result?.ways.length ?? 0) - 1;
  const isCellSelected =
    match.selectedCell.value !== null &&
    match.boardRules.value.has('elemental');
  return (
    <>
      {/* The numbers of an estimate change many times. */}
      <div
        class={styles.status}
        aria-live={result && !result.isFinal ? 'off' : 'polite'}
      >
        {isCellSelected ? (
          <CellElement />
        ) : isRivalTurn && !winner.value && !needsHand && !hasFailed.value ? (
          <p>{solverTexts.rivalTurn}</p>
        ) : (
          <Result />
        )}
      </div>
      <div class={styles.buttons}>
        <button
          type="button"
          class="button"
          disabled={!canUndo.value}
          onClick={undo}
        >
          {arenaTexts.undo}
        </button>
        {!winner.value && !needsHand && (
          <button
            type="button"
            class="button"
            aria-haspopup="dialog"
            disabled={!result}
            onClick={onDetails}
          >
            {count > 0 ? fill(phone.options, { count }) : phone.details}
          </button>
        )}
        {main()}
      </div>
    </>
  );
}

interface CardStatusProps {
  id: number;
  owner: Owner;
  children: ComponentChildren;
}

function CardStatus({ id, owner, children }: CardStatusProps) {
  const { itemTexts } = useMessages();
  const nameOf = useCardName();
  const isHidden = isCardHidden(id);
  return (
    <>
      <span class={styles.face} data-owner={owner}>
        <CardFace id={id} isHidden={isHidden} />
      </span>
      <span class={styles.card}>
        <b>{isHidden ? itemTexts.hidden.card : nameOf(id)}</b>
        <span>{children}</span>
      </span>
    </>
  );
}

/** The best play and its result. Without a play, the reason. */
function Result() {
  const { arenaTexts } = useMessages();
  const texts = useResultTexts();
  const shareOf = useWayShare();
  const result = solution.value;
  const best = result?.ways[0];
  const id = best && hands.value.player[slotOfPlay(best.move.card)];
  if (!result || result.isRough || !best || typeof id !== 'number')
    return (
      <div class={styles.summary}>
        <Summary />
      </div>
    );
  const { cell } = best.move;
  const isShare = result.kind === 'chance';
  return (
    <>
      <CardStatus id={id} owner="player">
        {fill(arenaTexts.cell, {
          row: Math.floor(cell / 3) + 1,
          column: (cell % 3) + 1,
        })}
      </CardStatus>
      <strong>{isShare ? shareOf(best, result) : texts[result.kind]}</strong>
    </>
  );
}
