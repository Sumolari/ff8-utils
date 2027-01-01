import { useSignal } from '@preact/signals';
import {
  showAllStory,
  startWithoutSpoilers,
  storyQuestionOpen,
} from '@/state/store';
import { storyQuestionShown } from '@/state/story-question';
import { DialogBody, DialogWindow } from './dialog-window';
import { useMessages } from './messages-context';
import styles from './story-question.module.css';
import { PointStep, StepText } from './story-step';

/** The first visit to a page with spoilers: all the story, or only the part that the player knows. */
export function StoryQuestion() {
  const { ui } = useMessages();
  const isSelecting = useSignal(false);
  return (
    <DialogWindow
      open={storyQuestionShown}
      title={isSelecting.value ? ui.story : ui.storyQuestion}
      class={styles.dialog}
      isRequired
    >
      {isSelecting.value ? (
        <PointStep
          onBack={() => {
            isSelecting.value = false;
          }}
          onConfirm={() => {
            storyQuestionOpen.value = false;
          }}
        />
      ) : (
        <SpoilerStep
          onHide={() => {
            startWithoutSpoilers();
            isSelecting.value = true;
          }}
        />
      )}
    </DialogWindow>
  );
}

function SpoilerStep({ onHide }: { onHide: () => void }) {
  const { ui } = useMessages();
  return (
    <>
      <DialogBody>
        <StepText>{ui.storyQuestionText}</StepText>
      </DialogBody>
      <div class={styles.answers}>
        <button type="button" class="button" onClick={onHide}>
          {ui.hideSpoilers}
        </button>
        <button type="button" class="button" onClick={showAllStory}>
          {ui.showAllStory}
        </button>
      </div>
    </>
  );
}
