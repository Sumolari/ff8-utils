import { useHiddenName, useStoryName } from '@/i18n/story-name';
import { isEventHidden, storyPickerOpen, storyPoint } from '@/state/store';
import { useMessages } from './messages-context';
import { StoryBar } from './story-bar';
import styles from './story-selector.module.css';

/** The bar with all the story, or the button that opens the list of points on a phone. */
export function StorySelector() {
  const { ui } = useMessages();
  const storyName = useStoryName();
  const hiddenName = useHiddenName();
  const story = storyPoint.value;
  return (
    <>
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
    </>
  );
}
