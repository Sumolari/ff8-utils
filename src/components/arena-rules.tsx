import type { ComponentChildren } from 'preact';
import { PATHS } from '@/i18n/routes';
import { BOARD_RULES, type BoardRule } from '@/logic/arena';
import { useArena } from './arena-context';
import styles from './arena-rules.module.css';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import { useMessages, usePage } from './messages-context';

export function RulesButton() {
  const { arenaTexts } = useMessages();
  const { rulesOpen } = useArena();
  return (
    <button
      type="button"
      class={`button button-icon ${styles.open}`}
      aria-haspopup="dialog"
      onClick={() => {
        rulesOpen.value = true;
      }}
    >
      {arenaTexts.rules}
    </button>
  );
}

interface DialogProps {
  /** The rules that do not change the board. */
  children?: ComponentChildren;
}

export function RulesDialog({ children }: DialogProps) {
  const { arenaTexts } = useMessages();
  const { rulesOpen } = useArena();
  return (
    <DialogWindow
      open={rulesOpen}
      title={arenaTexts.rules}
      class={styles.dialog}
    >
      <DialogBody>
        <ul class={styles.rules}>
          {children}
          {BOARD_RULES.map((rule) => (
            <RuleSwitch key={rule} rule={rule} hasHint />
          ))}
        </ul>
        <RuleNotes />
      </DialogBody>
      <DialogActions />
    </DialogWindow>
  );
}

export function RuleNotes() {
  const { language, messages } = usePage();
  const { arenaTexts } = messages;
  const rules = useArena().boardRules.value;
  return (
    <>
      {rules.has('sameWall') && !rules.has('same') && (
        <p class={styles.warning}>{arenaTexts.wallNeedsSame}</p>
      )}
      <a class={styles.link} href={PATHS[language].gameRules}>
        {arenaTexts.learnRules}
      </a>
    </>
  );
}

interface SwitchProps {
  rule: BoardRule;
  hasHint?: boolean;
}

export function RuleSwitch({ rule, hasHint }: SwitchProps) {
  const { arenaTexts, playerTexts } = useMessages();
  const { boardRules, setBoardRule } = useArena();
  return (
    <li>
      <label class={styles.switch}>
        <input
          type="checkbox"
          aria-describedby={hasHint ? `rule-${rule}` : undefined}
          checked={boardRules.value.has(rule)}
          onChange={({ currentTarget }) =>
            setBoardRule(rule, currentTarget.checked)
          }
        />
        {playerTexts.rules[rule].name}
      </label>
      {hasHint && <p id={`rule-${rule}`}>{arenaTexts.ruleHints[rule]}</p>}
    </li>
  );
}
