import { computed } from '@preact/signals';
import type { Page } from '@/i18n/routes';
import { shownPage } from './selection';
import {
  abilityDetail,
  mentions,
  searchOpen,
  settingsOpen,
  spellDetail,
  storyQuestionOpen,
} from './store';
import { offerOpen } from './team';

/** These pages are the same with and without spoilers, until the user opens a panel. */
export const PAGES_WITHOUT_SPOILERS: readonly Page[] = [
  'builder',
  'spellList',
  'best',
  'abilityList',
  'about',
];

/** The user wants to open a panel with spoilers. It waits for the answer. */
const isPanelWaiting = computed(
  () =>
    spellDetail.selected.value !== null ||
    abilityDetail.selected.value !== null ||
    mentions.value.length > 0 ||
    searchOpen.value ||
    settingsOpen.value,
);

/** The question waits for a page or a panel with spoilers. A shared build asks the same question with more answers. */
export const storyQuestionShown = computed(
  () =>
    storyQuestionOpen.value &&
    !offerOpen.value &&
    shownPage.value !== undefined &&
    (isPanelWaiting.value || !PAGES_WITHOUT_SPOILERS.includes(shownPage.value)),
);
