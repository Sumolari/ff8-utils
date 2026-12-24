import { useEffect, useRef, useState } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { useStoryName } from '@/i18n/story-name';
import {
  DISCS,
  type DiscNumber,
  discOf,
  LAST_POINT,
  STORY_POINTS,
} from '@/logic/story';
import {
  isEventHidden,
  revealEvent,
  selectStory,
  showSpoilers,
  storyPickerOpen,
  storyPoint,
} from '@/state/store';
import { Dialog } from './dialog';
import { useMessages } from './messages-context';
import styles from './story-picker.module.css';
import { Window } from './window';

/** First the disc, which is not a spoiler, and then an event of the disc. */
export function StoryPicker() {
  const { ui } = useMessages();
  return (
    <Dialog open={storyPickerOpen} label={ui.story} class={styles.dialog}>
      <Window title={ui.story} class={styles.window}>
        <Levels />
      </Window>
    </Dialog>
  );
}

function Levels() {
  const { ui } = useMessages();
  const story = storyPoint.value;
  const [disc, setDisc] = useState<DiscNumber | null>(
    story === LAST_POINT ? null : discOf(story),
  );
  const options = useRef<HTMLDivElement>(null);
  const shown = useRef(disc);
  // The button with the focus goes away with its list.
  useEffect(() => {
    if (shown.current === disc) return;
    shown.current = disc;
    options.current?.querySelector('button')?.focus();
  }, [disc]);
  return (
    <>
      {disc && !showSpoilers.value && (
        <p class={styles.hint}>{ui.storyPickerHint}</p>
      )}
      <div ref={options} class={styles.scroller} data-scroll="y">
        {disc ? (
          <Events key={disc} disc={disc} />
        ) : (
          <Discs onSelect={setDisc} />
        )}
      </div>
      <div class={styles.actions}>
        {disc && (
          <button type="button" class="button" onClick={() => setDisc(null)}>
            {ui.back}
          </button>
        )}
        <button
          type="button"
          class="button button-main"
          onClick={() => {
            storyPickerOpen.value = false;
          }}
        >
          {ui.close}
        </button>
      </div>
    </>
  );
}

function Discs({ onSelect }: { onSelect: (disc: DiscNumber) => void }) {
  const { ui } = useMessages();
  const story = storyPoint.value;
  return (
    <ul class={styles.options}>
      {DISCS.map((disc) => (
        <li key={disc}>
          <button
            type="button"
            class={styles.disc}
            data-current={discOf(story) === disc || undefined}
            onClick={() => onSelect(disc)}
          >
            {fill(ui.disc, { disc })}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Events({ disc }: { disc: DiscNumber }) {
  const { ui } = useMessages();
  const storyName = useStoryName();
  return (
    <ul class={styles.options} aria-label={fill(ui.disc, { disc })}>
      {STORY_POINTS[disc].map((story, number) => {
        const isHidden = isEventHidden(story);
        return (
          <li key={story}>
            <button
              type="button"
              aria-pressed={storyPoint.value === story}
              onClick={() =>
                isHidden ? revealEvent(story) : selectStory(story)
              }
            >
              {isHidden ? (
                <>
                  <span class="visually-hidden">
                    {fill(ui.hiddenEvent, { number })}
                  </span>
                  <span aria-hidden="true" class={styles.number}>
                    {number}
                  </span>
                  <span class="hidden-name" />
                </>
              ) : (
                storyName(story)
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
