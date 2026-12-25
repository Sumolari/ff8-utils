import { fill } from '@/i18n/format';
import { useEventName, useStoryName } from '@/i18n/story-name';
import { type EnemyName, storyPeriods } from '@/logic/enemies';
import { discOf, type Period, STORY_POINTS } from '@/logic/story';
import { isEventHidden, revealEvent } from '@/state/store';
import styles from './enemy-story.module.css';
import { useMessages } from './messages-context';

/** The parts of the story with the enemy. The disc is not a spoiler. */
export function EnemyStory({ enemy }: { enemy: EnemyName }) {
  const { ui } = useMessages();
  return (
    <ul class={styles.periods}>
      {storyPeriods(enemy).map(([first, last]) => (
        <li key={first}>
          {first === last ? (
            <Point story={first} />
          ) : (
            <>
              <Point story={first} label={ui.from} />
              <Point story={last} label={ui.until} />
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

interface PointProps {
  story: number;
  /** Tells screen readers which end of the period it is. */
  label?: string;
  /** The visible text around the name of the event. */
  text?: string;
}

function Point({ story, label, text }: PointProps) {
  const { ui } = useMessages();
  const storyName = useStoryName();
  const eventName = useEventName();
  const disc = discOf(story);
  const [before, after] = text?.split('{event}') ?? [];
  return (
    <div class={styles.point}>
      <span class={styles.disc}>
        {label && <span class="visually-hidden">{label} </span>}
        {fill(ui.disc, { disc })}
      </span>
      {isEventHidden(story) ? (
        <button
          type="button"
          class={styles.hidden}
          onClick={() => revealEvent(story)}
        >
          {before && <span class={styles.before}>{before}</span>}
          <span class="visually-hidden">
            {fill(ui.hiddenEvent, {
              number: STORY_POINTS[disc].filter((point) => point < story)
                .length,
            })}
          </span>
          <span class="hidden-name" />
        </button>
      ) : (
        <span>
          {before}
          {text ? eventName(story) : storyName(story)}
          {after}
        </span>
      )}
    </div>
  );
}

/** The parts of the story in which the player can find a place or a draw point. */
export function StoryPeriods({ periods }: { periods: Period[] }) {
  const { ui, zoneTexts } = useMessages();
  return (
    <ul class={styles.periods}>
      {periods.map(([from, until]) => (
        <li key={from}>
          {from ? (
            <Point story={from} text={zoneTexts.from} />
          ) : (
            <End disc={fill(ui.disc, { disc: 1 })} text={zoneTexts.fromStart} />
          )}
          {until === undefined ? (
            <End disc={fill(ui.disc, { disc: 4 })} text={zoneTexts.untilEnd} />
          ) : (
            <Point story={until} text={zoneTexts.until} />
          )}
        </li>
      ))}
    </ul>
  );
}

function End({ disc, text }: { disc: string; text: string }) {
  return (
    <div class={styles.point}>
      <span class={styles.disc}>{disc}</span>
      <span>{text}</span>
    </div>
  );
}
