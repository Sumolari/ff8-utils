import { useSignal } from '@preact/signals';
import { useMemo } from 'preact/hooks';
import { PATHS } from '@/i18n/routes';
import type { BoardRule } from '@/logic/arena';
import { CARDS } from '@/logic/cards';
import { SANDBOX, SANDBOX_CARDS } from '@/logic/rule-examples';
import { createArena } from '@/state/arena';
import { isCardHidden } from '@/state/store';
import { ArenaBoard } from './arena-board';
import { CardEntry, RemovalArea } from './arena-cards';
import { ArenaContext, useCardCancel } from './arena-context';
import { CardGhost } from './arena-ghost';
import { OwnerPicker } from './arena-owner';
import { RuleSwitch } from './arena-rules';
import { AlbumGroup } from './card-album';
import { usePage } from './messages-context';
import { PlaySteps } from './play-steps';
import styles from './rule-sandbox.module.css';

const RULES: BoardRule[] = ['same', 'plus', 'sameWall'];

const randomCards = () =>
  CARDS.filter(({ id }) => !isCardHidden(id))
    .map(({ id }) => ({ id, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, SANDBOX_CARDS.length)
    .map(({ id }) => id);

/** A free board to test the rules with some cards. */
export function RuleSandbox() {
  const { language, messages } = usePage();
  const { arenaTexts, gameRuleTexts, pages } = messages;
  const arena = useMemo(() => createArena(SANDBOX), []);
  useCardCancel(arena);
  const cards = useSignal(SANDBOX_CARDS);
  const { boardRules, nextOwner, restart, shownPlay } = arena;
  const rules = boardRules.value;
  return (
    <ArenaContext.Provider value={arena}>
      <div data-arena class={styles.sandbox}>
        <div class={styles.board}>
          <ArenaBoard>
            <button
              type="button"
              class={`button button-icon ${styles.restart}`}
              onClick={() => {
                restart();
                cards.value = SANDBOX_CARDS;
              }}
            >
              {gameRuleTexts.restart}
            </button>
          </ArenaBoard>
        </div>
        <div class={styles.tools}>
          <ul class={styles.rules} aria-label={arenaTexts.rules}>
            {RULES.map((rule) => (
              <RuleSwitch key={rule} rule={rule} />
            ))}
          </ul>
          <p class={styles.warning}>
            {rules.has('sameWall') && !rules.has('same')
              ? arenaTexts.wallNeedsSame
              : ''}
          </p>
          <OwnerPicker />
          <div class={styles.cards} data-owner={nextOwner.value}>
            <AlbumGroup title={arenaTexts.cards}>
              {cards.value.map((id) => (
                <CardEntry key={id} id={id} />
              ))}
            </AlbumGroup>
            <RemovalArea />
          </div>
          <button
            type="button"
            class={`button ${styles.deal}`}
            onClick={() => {
              cards.value = randomCards();
            }}
          >
            {gameRuleTexts.otherCards}
          </button>
          <section class={styles.steps}>
            <h3>{gameRuleTexts.steps}</h3>
            {shownPlay.value ? (
              <PlaySteps play={shownPlay.value} />
            ) : (
              <p>{gameRuleTexts.noSteps}</p>
            )}
          </section>
        </div>
        <CardGhost />
      </div>
      <p>
        {gameRuleTexts.allCards}{' '}
        <a class={styles.link} href={PATHS[language].arena}>
          {pages.arena}
        </a>
      </p>
    </ArenaContext.Provider>
  );
}
