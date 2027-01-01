import type { Signal } from '@preact/signals';
import { fill } from '@/i18n/format';
import { afterQuestion } from '@/state/after-question';
import {
  hasRevealed,
  hideRevealed,
  settingsOpen,
  showSpoilers,
} from '@/state/store';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import { InfoTip } from './info-tip';
import { useMessages } from './messages-context';
import { PartyLevels } from './party-levels';
import styles from './settings-dialog.module.css';
import { StorySelector } from './story-selector';

const settings = afterQuestion(settingsOpen);

export function SettingsDialog() {
  const { ui } = useMessages();
  return (
    <DialogWindow open={settings} title={ui.settings} class={styles.dialog}>
      <DialogBody>
        <div class={styles.sections}>
          <StorySettings />
          <PartyLevels />
        </div>
      </DialogBody>
      <DialogActions />
    </DialogWindow>
  );
}

function StorySettings() {
  const { ui } = useMessages();
  return (
    <section class={styles.section}>
      <h3>{ui.story}</h3>
      <div class={styles.options}>
        <Option
          id="spoilers-hint"
          value={showSpoilers}
          label={ui.spoilers}
          hint={ui.spoilersHint}
        />
        <button
          type="button"
          class={`button ${styles.reset}`}
          aria-disabled={!hasRevealed.value}
          onClick={hideRevealed}
        >
          {ui.resetSpoilers}
        </button>
      </div>
      <p class={styles.hint}>{ui.storyHint}</p>
      <StorySelector />
    </section>
  );
}

interface OptionProps {
  id: string;
  value: Signal<boolean>;
  label: string;
  hint: string;
}

function Option({ id, value, label, hint }: OptionProps) {
  const { ui } = useMessages();
  return (
    <>
      <label>
        <input
          type="checkbox"
          aria-describedby={id}
          checked={value.value}
          onChange={({ currentTarget }) => {
            value.value = currentTarget.checked;
          }}
        />
        {label}
      </label>
      <InfoTip
        id={id}
        label={fill(ui.moreInformationAbout, { title: label })}
        text={hint}
        class={styles.info}
      />
    </>
  );
}
