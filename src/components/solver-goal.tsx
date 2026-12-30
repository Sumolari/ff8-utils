import type { ComponentChildren } from 'preact';
import { fill } from '@/i18n/format';
import {
  cardsWon,
  rivalScore,
  TRADE_RULES,
  TRADE_SCORES,
} from '@/logic/trade-rules';
import {
  goal,
  hands,
  leastScore,
  tradeRule,
  wantedCard,
  wantedSlot,
} from '@/state/solver';
import { isCardHidden } from '@/state/store';
import { CardFace } from './card-face';
import { useCardName } from './item-name';
import { useMessages } from './messages-context';
import styles from './solver-page.module.css';

/** What the user wants to win, which depends on the trade rule of the match. */
export function SolverGoal() {
  return (
    <div class={styles.goal}>
      <TradeSelect />
      {tradeRule.value === 'direct' && <WantedCard />}
      <GoalText />
    </div>
  );
}

export function TradeSelect() {
  const { gameRuleTexts, playerTexts } = useMessages();
  const names = {
    one: playerTexts.rules.one.name,
    ...gameRuleTexts.trade.names,
  };
  return (
    <>
      <Options label={playerTexts.tradeRule}>
        {TRADE_RULES.map((rule) => (
          <button
            key={rule}
            type="button"
            aria-pressed={tradeRule.value === rule}
            onClick={() => {
              tradeRule.value = rule;
            }}
          >
            {names[rule]}
          </button>
        ))}
      </Options>
      {tradeRule.value === 'diff' && <CardCount />}
    </>
  );
}

function Options(props: { label: string; children: ComponentChildren }) {
  const { children, label } = props;
  return (
    <div class={styles.options}>
      <span aria-hidden="true">{label}</span>
      {/* biome-ignore lint/a11y/useSemanticElements: the group is not a part of a form. */}
      <div role="group" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

function CardCount() {
  const { solverTexts } = useMessages();
  return (
    <Options label={solverTexts.goal.cardsToWin}>
      {TRADE_SCORES.filter((score) => cardsWon('diff', score) > 0).map(
        (score) => (
          <button
            key={score}
            type="button"
            aria-pressed={leastScore.value === score}
            onClick={() => {
              leastScore.value = score;
            }}
          >
            {cardsWon('diff', score)}
          </button>
        ),
      )}
    </Options>
  );
}

export function WantedCard() {
  const { itemTexts, solverTexts } = useMessages();
  const nameOf = useCardName();
  const known = new Set(hands.value.rival.filter((id) => id !== null));
  return (
    <>
      <Options label={solverTexts.goal.cardToWin}>
        <button
          type="button"
          aria-pressed={wantedSlot.value === null}
          onClick={() => {
            wantedCard.value = null;
          }}
        >
          {solverTexts.goal.anyCard}
        </button>
        {[...known].map((id) => {
          const isHidden = isCardHidden(id);
          return (
            <button
              key={id}
              type="button"
              class={styles.wanted}
              data-owner="rival"
              aria-pressed={
                wantedSlot.value !== null && wantedCard.value === id
              }
              onClick={() => {
                wantedCard.value = id;
              }}
            >
              <CardFace id={id} isHidden={isHidden} isSmall />
              <span class="visually-hidden">
                {isHidden ? itemTexts.hidden.card : nameOf(id)}
              </span>
            </button>
          );
        })}
      </Options>
      {known.size === 0 && (
        <p class={styles.note}>{solverTexts.goal.addCard}</p>
      )}
    </>
  );
}

export function GoalText() {
  const { itemTexts, solverTexts } = useMessages();
  const nameOf = useCardName();
  if (!goal.value) return null;
  const { kept, score } = goal.value;
  const textOf = () => {
    if (!kept)
      return fill(solverTexts.goal.byScore, {
        score,
        rival: rivalScore(score),
      });
    const id = wantedCard.value;
    if (wantedSlot.value === null || id === null)
      return solverTexts.goal.winAny;
    const card = isCardHidden(id) ? itemTexts.hidden.card : nameOf(id);
    return fill(solverTexts.goal.winCard, { card });
  };
  return <p>{textOf()}</p>;
}
