import type { ComponentChildren } from 'preact';
import { fill } from '@/i18n/format';
import { useEventName, useStoryName } from '@/i18n/story-name';
import { type EnemyName, storyPeriods } from '@/logic/enemies';
import {
  discOf,
  type NowPlace,
  type Period,
  placeOfNow,
  STORY_POINTS,
} from '@/logic/story';
import { isEventHidden, revealEvent, storyPoint } from '@/state/store';
import styles from './enemy-story.module.css';
import { useMessages } from './messages-context';

/** The parts of the story with the enemy. The disc is not a spoiler. */
export function EnemyStory({ enemy }: { enemy: EnemyName }) {
  const { ui } = useMessages();
  const periods = storyPeriods(enemy);
  return (
    <Line
      periods={periods}
      first={([first, last], isNow) => (
        <Point
          story={first}
          label={first === last ? undefined : ui.from}
          isNow={isNow}
        />
      )}
      last={([first, last], isNow) =>
        first !== last && <Point story={last} label={ui.until} isNow={isNow} />
      }
    />
  );
}

/** The parts of the story in which the player can find something. */
export function StoryPeriods({
  periods,
  hasNow = true,
}: {
  periods: Period[];
  /** It also shows the point of the user. */
  hasNow?: boolean;
}) {
  const { ui, zoneTexts } = useMessages();
  return (
    <Line
      periods={periods}
      hasNow={hasNow}
      first={([from], isNow) =>
        from ? (
          <Point story={from} text={zoneTexts.from} isNow={isNow} />
        ) : (
          <End
            disc={fill(ui.disc, { disc: 1 })}
            text={zoneTexts.fromStart}
            isNow={isNow}
          />
        )
      }
      last={([, until], isNow) =>
        until === undefined ? (
          <End disc={fill(ui.disc, { disc: 4 })} text={zoneTexts.untilEnd} />
        ) : (
          <Point story={until} text={zoneTexts.until} isNow={isNow} />
        )
      }
    />
  );
}

interface LineProps<T extends Period> {
  periods: T[];
  hasNow?: boolean;
  first: (period: T, isNow: boolean) => ComponentChildren;
  last: (period: T, isNow: boolean) => ComponentChildren;
}

/** The periods, and the point of the user before, inside or after them. */
function Line<T extends Period>({
  periods,
  hasNow = true,
  first,
  last,
}: LineProps<T>) {
  const { zoneTexts } = useMessages();
  if (!periods.length) return null;
  const story = storyPoint.value;
  const { place, index } = placeOfNow(periods, story);
  const now = <Point story={story} text={zoneTexts.now} isNow />;
  const isAt = (wanted: NowPlace, own: number) =>
    hasNow && place === wanted && index === own;
  return (
    <ul class={styles.periods}>
      {periods.map((period, own) => [
        isAt('before', own) && <li key="now">{now}</li>,
        <li key={period[0]}>
          {first(period, isAt('first', own))}
          {isAt('inside', own) && now}
          {last(period, isAt('last', own))}
        </li>,
      ])}
      {isAt('before', periods.length) && <li key="now">{now}</li>}
    </ul>
  );
}

interface PointProps {
  story: number;
  /** Tells screen readers which end of the period it is. */
  label?: string;
  /** The visible text around the name of the event. */
  text?: string;
  /** The user is at this point of the story. */
  isNow?: boolean;
}

function Point({ story, label, text, isNow }: PointProps) {
  const { ui, zoneTexts } = useMessages();
  const storyName = useStoryName();
  const eventName = useEventName();
  const disc = discOf(story);
  const [before, after] = text?.split('{event}') ?? [];
  const mark = isNow && text !== zoneTexts.now && ` ${zoneTexts.nowMark}`;
  return (
    <div class={styles.point} data-now={isNow || undefined}>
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
          {mark && <span class={styles.before}>{mark}</span>}
        </button>
      ) : (
        <span>
          {before}
          {text ? eventName(story) : storyName(story)}
          {after}
          {mark}
        </span>
      )}
    </div>
  );
}

interface EndProps {
  disc: string;
  text: string;
  isNow?: boolean;
}

function End({ disc, text, isNow }: EndProps) {
  const { zoneTexts } = useMessages();
  return (
    <div class={styles.point} data-now={isNow || undefined}>
      <span class={styles.disc}>{disc}</span>
      <span>
        {text}
        {isNow && ` ${zoneTexts.nowMark}`}
      </span>
    </div>
  );
}
