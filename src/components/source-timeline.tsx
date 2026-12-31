import { fill } from '@/i18n/format';
import { useEventName } from '@/i18n/story-name';
import { periodsOf, STORY_SOURCES, sourcesOf } from '@/logic/items';
import {
  DISCS,
  discOf,
  type Period,
  progressAt,
  STORY_POINTS,
  timelineLength,
} from '@/logic/story';
import { isEventHidden, openSource, storyPoint } from '@/state/store';
import { HoverTip } from './hover-tip';
import { ItemIcon } from './item-icon';
import { useMessages } from './messages-context';
import { PanelGroup } from './panel-group';
import styles from './source-timeline.module.css';

const percent = (value: number) => `${value * 100}%`;
const MARK_STEP = 10;
const marksOf = (length: number) =>
  Array.from(
    { length: Math.ceil(length / MARK_STEP) },
    (_, index) => (index * MARK_STEP) / length,
  );
/** The name of a disc with less space ends at the end of the line. */
const SMALLEST_DISC = 0.09;

/** When the player can get an item: one line for each way, with all the story from left to right. */
export function SourceTimeline({ item }: { item: number }) {
  const { itemTexts, ui } = useMessages();
  const sources = STORY_SOURCES.filter((source) =>
    (sourcesOf(item) as string[]).includes(source),
  );
  const nameOf = usePointName();
  if (!sources.length) return null;
  const now = percent(progressAt(storyPoint.value));
  const starts = DISCS.map((disc) => progressAt(STORY_POINTS[disc][0]));
  const marks = marksOf(timelineLength());
  return (
    <PanelGroup title={itemTexts.when}>
      <div class={styles.timeline}>
        <p aria-hidden="true" class={styles.discs}>
          {DISCS.map((disc, index) => {
            const width = (starts[index + 1] ?? 1) - starts[index];
            const name = fill(ui.disc, { disc });
            return width < SMALLEST_DISC ? (
              <small key={disc} class={styles.smallDisc}>
                <span>{name}</span>
                <span>{disc}</span>
              </small>
            ) : (
              <small key={disc} style={{ left: percent(starts[index]) }}>
                {name}
              </small>
            );
          })}
        </p>
        <ul>
          {sources.map((source) => (
            <li key={source}>
              <button
                type="button"
                class={styles.name}
                aria-label={fill(itemTexts.whenOf, {
                  action: itemTexts.actions[source],
                })}
                onClick={() => openSource({ type: 'periods', item, source })}
              >
                <ItemIcon name={source} />
                <span>{itemTexts.actions[source]}</span>
              </button>
              <div aria-hidden="true" class={styles.line}>
                {marks.map((mark) => (
                  <i
                    key={mark}
                    class={styles.mark}
                    style={{ left: percent(mark) }}
                  />
                ))}
                {starts.slice(1).map((start) => (
                  <i
                    key={start}
                    class={styles.disc}
                    style={{ left: percent(start) }}
                  />
                ))}
                <Periods periods={periodsOf(item, source)} />
              </div>
            </li>
          ))}
        </ul>
        <span aria-hidden="true" class={styles.nowArea}>
          <i class={styles.now} style={{ left: now }} />
        </span>
      </div>
      <p class={styles.legend}>
        {fill(itemTexts.yourPoint, { event: nameOf(storyPoint.value) })}
      </p>
    </PanelGroup>
  );
}

/** Returns a function that gives the name of an event, if it is not a spoiler. */
const usePointName = () => {
  const { itemTexts } = useMessages();
  const eventName = useEventName();
  return (story: number) =>
    isEventHidden(story)
      ? fill(itemTexts.hiddenEdge, { disc: discOf(story) })
      : eventName(story);
};

/** The part of the line, on each side of an edge, that shows its name. */
const REACH = 0.03;

function Periods({ periods }: { periods: Period[] }) {
  const { zoneTexts } = useMessages();
  const nameOf = usePointName();
  const edges = periods.flatMap(([from, until]) => [
    {
      at: progressAt(from),
      text: from
        ? fill(zoneTexts.from, { event: nameOf(from) })
        : zoneTexts.fromStart,
    },
    {
      at: until === undefined ? 1 : progressAt(until),
      text:
        until === undefined
          ? zoneTexts.untilEnd
          : fill(zoneTexts.until, { event: nameOf(until) }),
    },
  ]);
  const middle = (a: number, b?: { at: number }) =>
    b ? (a + b.at) / 2 : undefined;
  return (
    <>
      {periods.map(([from, until]) => {
        const start = progressAt(from);
        const end = until === undefined ? 1 : progressAt(until);
        return (
          <b
            key={from}
            style={{ left: percent(start), width: percent(end - start) }}
          />
        );
      })}
      {edges.map(({ at, text }, index) => {
        const low = Math.max(
          at - REACH,
          middle(at, edges[index - 1]) ?? -REACH,
        );
        const high = Math.min(
          at + REACH,
          middle(at, edges[index + 1]) ?? 1 + REACH,
        );
        return (
          <span
            key={`${at} ${text}`}
            class={styles.edge}
            style={{
              left: percent(low),
              width: percent(high - low),
              '--at': high > low ? percent((at - low) / (high - low)) : '0%',
            }}
          >
            <HoverTip text={text} class={styles.edgeMark} />
          </span>
        );
      })}
    </>
  );
}
