import type { Signal } from '@preact/signals';
import { storyQuestionOpen } from './store';

type Open = Pick<Signal<boolean>, 'value'>;

/** A panel with spoilers opens only after the user answers the question about them. */
export const afterQuestion = (open: Open): Open => ({
  get value() {
    return open.value && !storyQuestionOpen.value;
  },
  set value(isOpen) {
    open.value = isOpen;
  },
});
