import { fill } from '@/i18n/format';
import { useStoryName } from '@/i18n/story-name';
import { type EnemyName, storyPeriods } from '@/logic/enemies';
import { discOf, STORY_POINTS } from '@/logic/story';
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

function Point({ story, label }: { story: number; label?: string }) {
  const { ui } = useMessages();
  const storyName = useStoryName();
  const disc = discOf(story);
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
          <span class="visually-hidden">
            {fill(ui.hiddenEvent, {
              number: STORY_POINTS[disc].indexOf(story),
            })}
          </span>
          <span class="hidden-name" />
        </button>
      ) : (
        <span>{storyName(story)}</span>
      )}
    </div>
  );
}
