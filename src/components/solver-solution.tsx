import { fill } from '@/i18n/format';
import type { PlanStep, Solution, Way } from '@/logic/solver';
import {
  goal,
  hands,
  hasFailed,
  isGoalReached,
  isPaused,
  isUnpredictable,
  playWay,
  progress,
  slotOfPlay,
  solution,
  turn,
  winner,
} from '@/state/solver';
import { isCardHidden } from '@/state/store';
import { CardFace } from './card-face';
import { useCardName } from './item-name';
import { useFormats, useMessages, usePage } from './messages-context';
import { SolverGoal } from './solver-goal';
import styles from './solver-page.module.css';

/** A share that is not complete must not look complete, and a possible one must not look impossible. */
const percentOf = (share: number) => {
  if (share === 0 || share === 1) return share * 100;
  return Math.min(99, Math.max(1, Math.round(share * 100)));
};

/** The results speak about the victory, or about the goal if it is a different one. */
export const useResultTexts = () => {
  const { solverTexts } = useMessages();
  return goal.value
    ? { ...solverTexts, ...solverTexts.goal.results }
    : solverTexts;
};

/** The share and its margin, with one decimal when the margin is small. */
const useShare = () => {
  const { language } = usePage();
  return (share: number, margin?: number) => {
    if (margin === undefined) return { percent: percentOf(share), margin: '' };
    const digits = margin < 0.01 ? 1 : 0;
    const format = new Intl.NumberFormat(language, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    return {
      percent: format.format(share * 100),
      margin: format.format(Math.max(margin * 100, digits ? 0.1 : 1)),
    };
  };
};

/** The part of the matches that the user wins with a way. */
export const useWayShare = () => {
  const solverTexts = useResultTexts();
  const shareIn = useShare();
  return ({ margin, share }: Way, { isDuel, kind }: Solution) => {
    const text = () => {
      if (kind !== 'chance') return solverTexts.wins;
      return isDuel ? solverTexts.winsMargin : solverTexts.winnable;
    };
    return fill(text(), shareIn(share, margin));
  };
};

const UNITS = [
  { unit: 'day', seconds: 86400 },
  { unit: 'hour', seconds: 3600 },
  { unit: 'minute', seconds: 60 },
  { unit: 'second', seconds: 1 },
];
const durationIn = (language: string, time: number) => {
  const { seconds, unit } =
    UNITS.find((entry) => time >= entry.seconds) ?? UNITS[3];
  const value = time / seconds;
  return new Intl.NumberFormat(language, {
    style: 'unit',
    unit,
    unitDisplay: 'long',
    maximumFractionDigits: value < 10 && unit !== 'second' ? 1 : 0,
  }).format(Math.max(1, value));
};

export function SolverSolution() {
  return (
    <div class={styles.scroller} data-scroll="y">
      <div class={styles.result}>
        <SolverGoal />
        <SolutionDetails />
      </div>
    </div>
  );
}

interface DetailsProps {
  /** With it, the user can make the play of each way, and not only of the best one. */
  onPlay?: () => void;
}

export function SolutionDetails({ onPlay }: DetailsProps) {
  const { solverTexts } = useMessages();
  const result = solution.value;
  const isReady = !hands.value.player.includes(null);
  return (
    <>
      {/* The numbers of an estimate change many times. */}
      <div aria-live={result && !result.isFinal ? 'off' : 'polite'}>
        <Summary />
      </div>
      <WorkProgress />
      {result?.ways.map((way, index) => (
        <WayDetails
          key={`${way.move.card} ${way.move.cell}`}
          way={way}
          number={index + 1}
          result={result}
          onPlay={onPlay}
        />
      ))}
      {isUnpredictable.value && (
        <p class={styles.note}>{solverTexts.unpredictable}</p>
      )}
      {result && !result.sequence && result.ways.length > 0 && (
        <p class={styles.note}>{solverTexts.adapt}</p>
      )}
      {(!isReady || (result && result.kind !== 'sure')) &&
        hands.value.rival.includes(null) && (
          <p class={styles.note}>{solverTexts.rivalHint}</p>
        )}
    </>
  );
}

export function Summary() {
  const solverTexts = useResultTexts();
  const { formatNumber } = useFormats();
  const shareIn = useShare();
  const result = solution.value;
  if (winner.value)
    return (
      <>
        <h3>{solverTexts.over[winner.value]}</h3>
        {isGoalReached.value !== null && (
          <p>
            {isGoalReached.value
              ? solverTexts.goal.reached
              : solverTexts.goal.missed}
          </p>
        )}
      </>
    );
  if (hands.value.player.includes(null)) return <p>{solverTexts.needHand}</p>;
  if (hasFailed.value) return <p>{solverTexts.failed}</p>;
  if (!result) return <p>{solverTexts.working}</p>;
  const { isChecking, isDuel, isRough, kind, sequence, share } = result;
  if (isRough) return <p>{solverTexts.working}</p>;
  const isRivalTurn = turn.value === 'rival';
  const tested = formatNumber(result.hands);
  const values = shareIn(share, result.margin);
  const { percent } = values;
  const sureText = (isPlayer?: boolean) => {
    if (isRivalTurn)
      return isPlayer ? solverTexts.sureDuelRival : solverTexts.sureRival;
    return isPlayer ? solverTexts.sureDuelText : solverTexts.sureText;
  };
  const text = {
    sure: sureText(isDuel || sequence !== undefined),
    chance: fill(isDuel ? solverTexts.duelText : solverTexts.chanceText, {
      hands: tested,
    }),
    mistake: isRivalTurn
      ? fill(solverTexts.mistakeRival, { hands: tested, percent })
      : fill(solverTexts.mistakeText, { hands: tested }),
    lost: solverTexts.lostText,
    impossible: solverTexts.impossibleText,
  }[kind];
  return (
    <>
      <h3 data-kind={kind}>
        {fill(
          kind === 'chance' && isDuel ? solverTexts.duel : solverTexts[kind],
          values,
        )}
      </h3>
      <p>{text}</p>
      {isChecking && <p class={styles.note}>{solverTexts.checking}</p>}
      {isRivalTurn && !sequence && kind !== 'impossible' && kind !== 'lost' && (
        <p>
          <b>{solverTexts.rivalTurn}</b>
        </p>
      )}
    </>
  );
}

function WorkProgress() {
  const { solverTexts } = useMessages();
  const { formatNumber } = useFormats();
  const { language } = usePage();
  if (!progress.value || hasFailed.value) return null;
  const { done, left, total } = progress.value;
  return (
    <div class={styles.progress}>
      <progress aria-label={solverTexts.progress} value={done / total} />
      <p>
        {fill(solverTexts.evaluated, {
          done: formatNumber(done),
          total: formatNumber(total),
        })}
      </p>
      <p>
        {isPaused.value
          ? solverTexts.paused
          : fill(solverTexts.timeLeft, { time: durationIn(language, left) })}
      </p>
      <button
        type="button"
        class="button"
        onClick={() => {
          isPaused.value = !isPaused.value;
        }}
      >
        {isPaused.value ? solverTexts.resume : solverTexts.pause}
      </button>
    </div>
  );
}

interface WayProps extends DetailsProps {
  way: Way;
  number: number;
  result: Solution;
}

function WayDetails({ way, number, result, onPlay }: WayProps) {
  const solverTexts = useResultTexts();
  const shareOf = useWayShare();
  const isOnly = result.kind === 'sure';
  const title = fill(solverTexts.way, { number });
  return (
    <section class={styles.way} aria-label={title}>
      {!isOnly && (
        <h4>
          {title} {!result.isRough && <small>{shareOf(way, result)}</small>}
        </h4>
      )}
      <ol>
        {way.steps.map((step, index) => (
          <Step
            key={step.card}
            step={step}
            isCertain={index === 0 || result.sequence !== undefined}
          />
        ))}
      </ol>
      {(number === 1 || onPlay) && (
        <button
          type="button"
          class="button"
          onClick={() => {
            playWay(way.move);
            onPlay?.();
          }}
        >
          {solverTexts.play}
        </button>
      )}
    </section>
  );
}

function Step({ step, isCertain }: { step: PlanStep; isCertain?: boolean }) {
  const { arenaTexts, itemTexts, solverTexts } = useMessages();
  const nameOf = useCardName();
  const id = hands.value.player[slotOfPlay(step.card)];
  if (id === null || id === undefined) return null;
  const isHidden = isCardHidden(id);
  const place = fill(arenaTexts.cell, {
    row: Math.floor(step.cell / 3) + 1,
    column: (step.cell % 3) + 1,
  });
  return (
    <li>
      <span class={styles.face}>
        <CardFace id={id} isHidden={isHidden} isSmall />
      </span>
      <span class={styles.text}>
        <b>{isHidden ? itemTexts.hidden.card : nameOf(id)}</b>
        <span>{place}</span>
        {!isCertain && (
          <small>
            {fill(solverTexts.holds, { percent: percentOf(step.share) })}
          </small>
        )}
      </span>
      <span aria-hidden="true" class={styles.map}>
        {Array.from({ length: 9 }, (_, cell) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a cell is its position.
          <i key={cell} data-on={cell === step.cell || undefined} />
        ))}
      </span>
    </li>
  );
}
