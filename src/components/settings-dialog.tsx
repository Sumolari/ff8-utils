import { useHiddenName, useStoryName } from '@/i18n/story-name';
import {
  hasRevealed,
  hideRevealed,
  isEventHidden,
  settingsOpen,
  showSpoilers,
  storyPickerOpen,
  storyPoint,
} from '@/state/store';
import { Dialog } from './dialog';
import { InfoTip } from './info-tip';
import { useMessages } from './messages-context';
import { PartyLevels } from './party-levels';
import styles from './settings-dialog.module.css';
import { SpellFilter } from './spell-filter';
import { StoryBar } from './story-bar';
import { Window } from './window';

export function SettingsDialog() {
  const { ui } = useMessages();
  return (
    <Dialog open={settingsOpen} label={ui.settings} class={styles.dialog}>
      <Window title={ui.settings} class={styles.window}>
        <div class={styles.scroller} data-scroll="y">
          <div class={styles.sections}>
            <StorySettings />
            <PartyLevels />
            <SpellFilter />
          </div>
        </div>
        <button
          type="button"
          class={`button button-main ${styles.close}`}
          onClick={() => {
            settingsOpen.value = false;
          }}
        >
          {ui.close}
        </button>
      </Window>
    </Dialog>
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
      <div class={styles.spoilers}>
        <label>
          <input
            type="checkbox"
            aria-describedby="spoilers-hint"
            checked={showSpoilers.value}
            onChange={({ currentTarget }) => {
              showSpoilers.value = currentTarget.checked;
            }}
          />
          {ui.spoilers}
        </label>
        <InfoTip
          id="spoilers-hint"
          label={ui.moreInformation}
          text={ui.spoilersHint}
          class={styles.info}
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
