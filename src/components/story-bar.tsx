import { useRef } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { useHiddenName, useStoryName } from '@/i18n/story-name';
import { ALL_POINTS, DISCS, discOf, STORY_POINTS } from '@/logic/story';
import {
  isEventHidden,
  revealEvent,
  selectStory,
  storyPoint,
} from '@/state/store';
import { useMessages } from './messages-context';
import styles from './story-bar.module.css';

/** A pointer that moves more than this, in pixels, drags the slider. */
const CLICK_LIMIT = 4;

/** The mark at a horizontal position. The centre of the thumb is on the marks. */
const pointAt = (slider: HTMLInputElement, x: number) => {
  const { left, width } = slider.getBoundingClientRect();
  const thumb = Number.parseFloat(
    getComputedStyle(slider).getPropertyValue('--thumb'),
  );
  const last = ALL_POINTS.length - 1;
  const index = Math.round(((x - left - thumb / 2) / (width - thumb)) * last);
  return ALL_POINTS[Math.min(last, Math.max(0, index))];
};

/** The full story in one line. Each mark is a point, and each segment is a disc. */
export function StoryBar() {
  const { ui } = useMessages();
  const storyName = useStoryName();
  const hiddenName = useHiddenName();
  const story = storyPoint.value;
  const index = ALL_POINTS.indexOf(story);
  const isHidden = isEventHidden(story);
  const pressedAt = useRef<number | null>(null);
  return (
    <div class={styles.bar}>
      <div class={styles.controls}>
        <Step to={ALL_POINTS[index - 1]} label={ui.previousPoint} text="‹" />
        <div class={styles.line}>
          <Discs />
          <input
            type="range"
            class={styles.slider}
            style={{ '--points': ALL_POINTS.length }}
            min={0}
            max={ALL_POINTS.length - 1}
            value={index}
            aria-label={ui.story}
            aria-valuetext={isHidden ? hiddenName(story) : storyName(story)}
            onPointerDown={({ clientX }) => {
              pressedAt.current = clientX;
            }}
            // Not all the browsers move the slider to the place of a tap.
            onClick={({ currentTarget, clientX }) => {
              const start = pressedAt.current;
              pressedAt.current = null;
              if (start !== null && Math.abs(clientX - start) < CLICK_LIMIT)
                selectStory(pointAt(currentTarget, clientX));
            }}
            onInput={({ currentTarget }) =>
              selectStory(ALL_POINTS[currentTarget.valueAsNumber])
            }
          />
        </div>
        <Step to={ALL_POINTS[index + 1]} label={ui.nextPoint} text="›" />
      </div>
      <div class={styles.name}>
        {isHidden ? (
          <>
            <span class="hidden-name" />
            <button
              type="button"
              class="button"
              onClick={() => revealEvent(story)}
            >
              {ui.showName}
            </button>
          </>
        ) : (
          storyName(story)
        )}
      </div>
    </div>
  );
}

function Discs() {
  const { ui } = useMessages();
  const story = storyPoint.value;
  return (
    <div class={styles.discs}>
      {DISCS.map((disc) => (
        <div
          key={disc}
          class={styles.disc}
          style={{ flexGrow: STORY_POINTS[disc].length }}
          data-current={discOf(story) === disc || undefined}
        >
          <button
            type="button"
            class={styles.label}
            aria-label={fill(ui.discStart, { disc })}
            onClick={() => selectStory(STORY_POINTS[disc][0])}
          >
            {fill(ui.disc, { disc })}
          </button>
          <div aria-hidden="true" class={styles.points}>
            {STORY_POINTS[disc].map((point) => (
              <span key={point} data-past={point <= story || undefined} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

interface StepProps {
  to: number | undefined;
  label: string;
  text: string;
}

function Step({ to, label, text }: StepProps) {
  return (
    <button
      type="button"
      class={`button ${styles.step}`}
      aria-label={label}
      disabled={to === undefined}
      onClick={() => {
        if (to !== undefined) selectStory(to);
      }}
    >
      {text}
    </button>
  );
}
