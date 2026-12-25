import { useMessages } from '@/components/messages-context';
import { discOf, isDiscStart, LAST_POINT, STORY_POINTS } from '@/logic/story';
import { fill } from './format';

/** Returns a function that gives the name of the event itself, for a text that already has a preposition. */
export const useEventName = () => {
  const storyName = useStoryName();
  const { events } = useMessages();
  return (story: number) =>
    (story !== LAST_POINT &&
      !isDiscStart(story) &&
      (events as Record<string, string>)[story]) ||
    storyName(story);
};

/** Returns a function that gives the name of a point of the story. */
export const useStoryName = () => {
  const { events, ui } = useMessages();
  return (story: number) => {
    if (story === LAST_POINT) return ui.lastBattle;
    if (isDiscStart(story)) return fill(ui.discStart, { disc: discOf(story) });
    const event = (events as Record<string, string>)[story];
    return fill(ui.afterEvent, { event });
  };
};

/** Returns a function that identifies a hidden event, but does not tell its name. */
export const useHiddenName = () => {
  const { ui } = useMessages();
  return (story: number) => {
    const disc = discOf(story);
    return fill(ui.hiddenPoint, {
      disc,
      number: STORY_POINTS[disc].indexOf(story),
    });
  };
};
