import { fill } from '@/i18n/format';
import { type PlayResult, type Step, stepsOf } from '@/logic/arena';
import { sideText } from './card-face';
import { useCardName } from './item-name';
import { useMessages } from './messages-context';
import styles from './play-steps.module.css';

/** The numbers that the game compared in a play, and what each comparison did. */
export function PlaySteps({ play }: { play: PlayResult }) {
  return (
    <ul class={styles.steps}>
      {stepsOf(play).map((step) => (
        <StepLine
          key={`${step.from}-${step.side}`}
          step={step}
          board={play.board}
        />
      ))}
    </ul>
  );
}

const SIGNS = { equal: '=', greater: '>', less: '<' };

const formulaOf = ({ own, other, relation }: Step, edge: string) => {
  const [left, right] = [own, other].map(sideText);
  if (relation === 'wall') return `${left} = ${right} (${edge})`;
  if (relation === 'sum') return `${left} + ${right} = ${own + other}`;
  return `${left} ${SIGNS[relation]} ${right}`;
};

function StepLine({ step, board }: { step: Step } & Pick<PlayResult, 'board'>) {
  const { arenaTexts, gameRuleTexts } = useMessages();
  const nameOf = useCardName();
  const { from, to, side, cause, isOwn, relation } = step;
  const { sides, noCapture, ownCard, edge, combo } = gameRuleTexts;
  const cardName = (cell = from) => {
    const { card } = board[cell];
    return card ? nameOf(card.id) : '';
  };
  const ownText = relation === 'wall' ? arenaTexts.causes.same : ownCard;
  return (
    <li>
      <span>
        {cause === 'combo'
          ? fill(combo, { from: cardName(from), to: cardName(to) })
          : sides[side]}
      </span>
      <b>{formulaOf(step, edge)}</b>
      <span data-cause={cause ?? (isOwn ? 'own' : undefined)}>
        {cause ? arenaTexts.causes[cause] : isOwn ? ownText : noCapture}
      </span>
    </li>
  );
}
