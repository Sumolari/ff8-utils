import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { type PlayResult, playCard } from '@/logic/arena';
import { cardOf } from '@/logic/cards';
import {
  type ExampleName,
  RULE_EXAMPLES,
  type RuleExample,
} from '@/logic/rule-examples';
import { createArena } from '@/state/arena';
import { isClickOfDrag, startCardDrag } from '@/state/drag';
import { BoardTable, Preview } from './arena-board';
import { ArenaContext, useArena, useCardCancel } from './arena-context';
import { CardGhost } from './arena-ghost';
import { CardFace, sideText } from './card-face';
import { useCardName } from './item-name';
import { useFormats, useMessages } from './messages-context';
import { PlaySteps } from './play-steps';
import styles from './rule-example.module.css';

interface Props {
  name: ExampleName;
  /** The explanation of the rule. */
  children: ComponentChildren;
}

/** A board where the user can put one card on one cell, as many times as they want. */
export function RuleExampleBoard({ name, children }: Props) {
  const { gameRuleTexts } = useMessages();
  const example: RuleExample = RULE_EXAMPLES[name];
  const arena = useMemo(() => createArena(example), [example]);
  useCardCancel(arena);
  const play = useMemo(() => {
    const { start, goal, card, rules } = example;
    return playCard(start, goal, { id: card, owner: 'player' }, new Set(rules));
  }, [example]);
  return (
    <ArenaContext.Provider value={arena}>
      {/* biome-ignore lint/a11y/useSemanticElements: the group is not a part of a form. */}
      <div
        role="group"
        aria-label={gameRuleTexts.example}
        data-arena
        class={styles.example}
      >
        <div class={styles.text}>{children}</div>
        <div class={styles.hand}>
          <HandCard id={example.card} />
          <button
            type="button"
            class={`button button-icon ${styles.restart}`}
            onClick={arena.restart}
          >
            {gameRuleTexts.restart}
          </button>
        </div>
        <div class={styles.board}>
          <BoardTable />
        </div>
        <Outcome play={play} text={gameRuleTexts.examples[name].result} />
        <CardGhost />
      </div>
    </ArenaContext.Provider>
  );
}

function HandCard({ id }: { id: number }) {
  const { cardTexts, gameRuleTexts } = useMessages();
  const { formatSentences } = useFormats();
  const nameOf = useCardName();
  const arena = useArena();
  const { board, goal, heldCard, holdCard } = arena;
  const card = { id, owner: 'player' as const };
  const isPlaced = goal !== undefined && Boolean(board.value[goal].card);
  const [top, left, right, bottom] = cardOf(id).values.map(sideText);
  const values = fill(cardTexts.values, { top, left, right, bottom });
  return (
    <div class={styles.card} data-owner="player">
      <span>{gameRuleTexts.yourCard}</span>
      <div>
        {!isPlaced && (
          <button
            type="button"
            data-card={id}
            aria-pressed={heldCard.value !== null}
            onPointerDown={(event) => startCardDrag(arena, event, card, null)}
            onContextMenu={(event) => event.preventDefault()}
            onClick={() => {
              if (!isClickOfDrag()) holdCard({ ...card, from: null });
            }}
          >
            <span class="visually-hidden">
              {formatSentences([nameOf(id), values])}
            </span>
            <CardFace id={id} />
          </button>
        )}
      </div>
    </div>
  );
}

/** The result always has its space, so that the page does not move when the user makes the play. */
function Outcome({ play, text }: { play: PlayResult; text: string }) {
  const { gameRuleTexts } = useMessages();
  const { cardPreview, heldCard, shownPlay } = useArena();
  const isShown = shownPlay.value !== null;
  const task = heldCard.value ? gameRuleTexts.drop : gameRuleTexts.task;
  return (
    <div class={styles.outcome}>
      <div aria-live="polite" class={styles.status}>
        <p data-off={isShown || undefined}>{task}</p>
        <p data-off={!isShown || undefined}>
          {cardPreview.value ? <Preview>{text}</Preview> : text}
        </p>
      </div>
      <div data-off={!isShown || undefined}>
        <PlaySteps play={play} />
      </div>
    </div>
  );
}
