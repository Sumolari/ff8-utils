import type { ExampleName } from '@/logic/rule-examples';
import {
  cardsWon,
  HIGHEST_TRADE_SCORE,
  rivalScore,
  TRADE_RULES,
  TRADE_SCORES,
} from '@/logic/trade-rules';
import styles from './game-rules-page.module.css';
import { useMessages } from './messages-context';
import { RuleExampleBoard } from './rule-example';
import { RuleSandbox } from './rule-sandbox';
import { Window } from './window';

const RULES = [
  ['capture', ['capture']],
  ['same', ['same', 'sameOwn', 'sameElemental']],
  ['plus', ['plus', 'plusOwn', 'plusPairs', 'plusPairsOwn']],
  ['sameWall', ['sameWall']],
  ['combo', ['combo', 'comboOnly']],
  ['elemental', ['elemental']],
] as const satisfies [string, ExampleName[]][];
const MATCH_RULES = ['open', 'random', 'suddenDeath'] as const;

export function GameRulesPage() {
  const { arenaTexts, gameRuleTexts, playerTexts } = useMessages();
  const titles = {
    capture: gameRuleTexts.capture,
    same: playerTexts.rules.same.name,
    plus: playerTexts.rules.plus.name,
    sameWall: playerTexts.rules.sameWall.name,
    combo: arenaTexts.causes.combo,
    elemental: playerTexts.rules.elemental.name,
  };
  return (
    <main class={styles.page} data-scroll="y">
      <div class={styles.blocks}>
        <p>{gameRuleTexts.intro}</p>
        {RULES.map(([rule, examples]) => (
          <Window key={rule} title={titles[rule]} class={styles.rule}>
            {examples.map((name) => (
              <Explanation key={name} name={name} />
            ))}
          </Window>
        ))}
        <Window title={gameRuleTexts.match.title} class={styles.rule}>
          {MATCH_RULES.map((rule) => (
            <TextRule
              key={rule}
              title={playerTexts.rules[rule].name}
              text={gameRuleTexts.match[rule]}
            />
          ))}
        </Window>
        <TradeRules />
        <Window title={gameRuleTexts.sandbox} class={styles.rule}>
          <p>{gameRuleTexts.sandboxText}</p>
          <RuleSandbox />
        </Window>
      </div>
    </main>
  );
}

function Explanation({ name }: { name: ExampleName }) {
  const { title, text } = useMessages().gameRuleTexts.examples[name];
  return (
    <div class={styles.explanation}>
      <RuleExampleBoard name={name}>
        <h3>{title}</h3>
        <Paragraphs text={text} />
      </RuleExampleBoard>
    </div>
  );
}

const Paragraphs = ({ text }: { text: string[] }) => (
  <>
    {text.map((paragraph) => (
      <p key={paragraph}>{paragraph}</p>
    ))}
  </>
);

/** A rule that does not change the plays, so it has no example. */
const TextRule = ({ title, text }: { title: string; text: string[] }) => (
  <div class={styles.explanation}>
    <h3>{title}</h3>
    <Paragraphs text={text} />
  </div>
);

function useTradeNames() {
  const { gameRuleTexts, playerTexts } = useMessages();
  return { one: playerTexts.rules.one.name, ...gameRuleTexts.trade.names };
}

function TradeRules() {
  const { trade } = useMessages().gameRuleTexts;
  const names = useTradeNames();
  return (
    <Window title={trade.title} class={styles.rule}>
      <div class={styles.explanation}>
        <Paragraphs text={trade.text} />
        <TradeTable />
      </div>
      {TRADE_RULES.map((rule) => (
        <TextRule key={rule} title={names[rule]} text={trade.rules[rule]} />
      ))}
    </Window>
  );
}

/** The cards that the winner takes with each rule and each final score. */
function TradeTable() {
  const { trade } = useMessages().gameRuleTexts;
  const names = useTradeNames();
  return (
    <table class={styles.trade}>
      <caption>{trade.caption}</caption>
      <thead>
        <tr>
          <th scope="col">{trade.score}</th>
          {TRADE_SCORES.map((score) => (
            <th key={score} scope="col">
              {score}–{rivalScore(score)}
              {score === rivalScore(score) && <small>{trade.draw}</small>}
              {score === HIGHEST_TRADE_SCORE && <small>{trade.orMore}</small>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {TRADE_RULES.map((rule) => (
          <tr key={rule}>
            <th scope="row">{names[rule]}</th>
            {rule === 'direct' ? (
              <td colSpan={TRADE_SCORES.length}>{trade.byColor}</td>
            ) : (
              TRADE_SCORES.map((score) => (
                <td key={score}>{cardsWon(rule, score)}</td>
              ))
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
