import type { Signal } from '@preact/signals';
import { fill } from '@/i18n/format';
import { useHiddenName, useStoryName } from '@/i18n/story-name';
import {
  countsCards,
  hasRevealed,
  hideRevealed,
  isEventHidden,
  settingsOpen,
  showSpoilers,
  storyPickerOpen,
  storyPoint,
} from '@/state/store';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import { InfoTip } from './info-tip';
import { useMessages } from './messages-context';
import { PartyLevels } from './party-levels';
import styles from './settings-dialog.module.css';
import { SpellFilter } from './spell-filter';
import { StoryBar } from './story-bar';

export function SettingsDialog() {
  const { ui } = useMessages();
  return (
    <DialogWindow open={settingsOpen} title={ui.settings} class={styles.dialog}>
      <DialogBody>
        <div class={styles.sections}>
          <StorySettings />
          <PartyLevels />
          <SpellFilter />
        </div>
      </DialogBody>
      <DialogActions />
    </DialogWindow>
  );
}

function StorySettings() {
  const { ui } = useMessages();
  const storyName = useStoryName();
  const hiddenName = useHiddenName();
  const story = storyPoint.value;
  return (
    <section class={`${styles.section} ${styles.story}`}>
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
        <div class={styles.cards}>
          <Option
            id="cards-hint"
            value={countsCards}
            label={ui.countCards}
            hint={ui.countCardsHint}
          />
        </div>
      </div>
      <p class={styles.hint}>{ui.storyHint}</p>
      <StoryBar />
      <button
        type="button"
        class={`button ${styles.picker}`}
        aria-haspopup="dialog"
        onClick={() => {
          storyPickerOpen.value = true;
        }}
      >
        {isEventHidden(story) ? (
          <>
            <span class="visually-hidden">{hiddenName(story)}</span>
            <span class="hidden-name" />
          </>
        ) : (
          <span>{storyName(story)}</span>
        )}
        <span class={styles.change}>{ui.change}</span>
      </button>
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
