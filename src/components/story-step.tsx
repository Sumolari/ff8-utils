import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { DialogActions, DialogBody } from './dialog-window';
import { useMessages } from './messages-context';
import styles from './story-question.module.css';
import { StorySelector } from './story-selector';

/** The text of a step. It gets the focus, because the button with the focus goes away with its step. */
export function StepText({ children }: { children: ComponentChildren }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <p ref={ref} tabIndex={-1} class={styles.text}>
      {children}
    </p>
  );
}

interface Props {
  onBack: () => void;
  onConfirm: () => void;
  /** More information about the selected point. */
  children?: ComponentChildren;
}

/** The selection of the story point, with a confirmation. */
export function PointStep({ onBack, onConfirm, children }: Props) {
  const { ui } = useMessages();
  return (
    <>
      <DialogBody>
        <StepText>{ui.selectPointText}</StepText>
        <StorySelector />
        {children}
      </DialogBody>
      <DialogActions hasClose={false}>
        <button type="button" class="button" onClick={onBack}>
          {ui.back}
        </button>
        <button type="button" class="button button-main" onClick={onConfirm}>
          {ui.confirm}
        </button>
      </DialogActions>
    </>
  );
}
