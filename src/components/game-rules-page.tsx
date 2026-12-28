import type { ExampleName } from '@/logic/rule-examples';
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
] as const satisfies [string, ExampleName[]][];

export function GameRulesPage() {
  const { arenaTexts, gameRuleTexts, playerTexts } = useMessages();
  const titles = {
    capture: gameRuleTexts.capture,
    same: playerTexts.rules.same.name,
    plus: playerTexts.rules.plus.name,
    sameWall: playerTexts.rules.sameWall.name,
    combo: arenaTexts.causes.combo,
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
        {text.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </RuleExampleBoard>
    </div>
  );
}
