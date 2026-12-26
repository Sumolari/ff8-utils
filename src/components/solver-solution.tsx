import { fill } from '@/i18n/format';
import type { PlanStep, Solution, Way } from '@/logic/solver';
import {
  hands,
  hasFailed,
  playWay,
  slotOfPlay,
  solution,
  turn,
  winner,
} from '@/state/solver';
import { isCardHidden } from '@/state/store';
import { CardFace } from './card-face';
import { useCardName } from './item-name';
import { useMessages } from './messages-context';
import styles from './solver-page.module.css';

/** A share that is not complete must not look complete, and a possible one must not look impossible. */
const percentOf = (share: number) => {
  if (share === 0 || share === 1) return share * 100;
  return Math.min(99, Math.max(1, Math.round(share * 100)));
};

export function SolverSolution() {
  const { solverTexts } = useMessages();
  const result = solution.value;
  const isReady = !hands.value.player.includes(null);
  return (
    <div class={styles.scroller} data-scroll="y">
      <div class={styles.result}>
        <div aria-live="polite">
          <Summary />
        </div>
        {result?.ways.map((way, index) => (
          <WayDetails
            key={`${way.move.card} ${way.move.cell}`}
            way={way}
            number={index + 1}
            result={result}
          />
        ))}
        {result && result.ways.length > 0 && (
          <p class={styles.note}>{solverTexts.adapt}</p>
        )}
        {(!isReady || (result && result.kind !== 'sure')) &&
          hands.value.rival.includes(null) && (
            <p class={styles.note}>{solverTexts.rivalHint}</p>
          )}
      </div>
    </div>
  );
}

function Summary() {
  const { solverTexts } = useMessages();
  const result = solution.value;
  if (winner.value) return <h3>{solverTexts.over[winner.value]}</h3>;
  if (hands.value.player.includes(null)) return <p>{solverTexts.needHand}</p>;
  if (hasFailed.value) return <p>{solverTexts.failed}</p>;
  if (!result) return <p>{solverTexts.working}</p>;
  const { hands: tested, isFinal, kind, share } = result;
  const isRivalTurn = turn.value === 'rival';
  const percent = percentOf(share);
  const text = {
    sure: isRivalTurn ? solverTexts.sureRival : solverTexts.sureText,
    chance: fill(solverTexts.chanceText, { hands: tested }),
    mistake: isRivalTurn
      ? fill(solverTexts.mistakeRival, { hands: tested, percent })
      : fill(solverTexts.mistakeText, { hands: tested }),
    impossible: solverTexts.impossibleText,
  }[kind];
  return (
    <>
      <h3 data-kind={kind}>{fill(solverTexts[kind], { percent })}</h3>
      <p>{text}</p>
      {!isFinal && <p class={styles.note}>{solverTexts.checking}</p>}
      {isRivalTurn && kind !== 'impossible' && (
        <p>
          <b>{solverTexts.rivalTurn}</b>
        </p>
      )}
    </>
  );
}

interface WayProps {
  way: Way;
  number: number;
  result: Solution;
}

function WayDetails({ way, number, result }: WayProps) {
  const { solverTexts } = useMessages();
  const isOnly = result.kind === 'sure';
  const title = fill(solverTexts.way, { number });
  return (
    <section class={styles.way} aria-label={title}>
      {!isOnly && (
        <h4>
          {title}{' '}
          <small>
            {fill(solverTexts.wins, { percent: percentOf(way.share) })}
          </small>
        </h4>
      )}
      <ol>
        {way.steps.map((step, index) => (
          <Step key={step.card} step={step} isFirst={index === 0} />
        ))}
      </ol>
      {number === 1 && (
        <button type="button" class="button" onClick={() => playWay(way.move)}>
          {solverTexts.play}
        </button>
      )}
    </section>
  );
}

function Step({ step, isFirst }: { step: PlanStep; isFirst: boolean }) {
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
        {!isFirst && (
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
