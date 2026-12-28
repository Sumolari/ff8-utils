import { collatorOf, formatsOf } from '@/i18n/format';
import type { Language } from '@/i18n/routes';
import { availableItems } from './store';

/** Does some slow work before the page needs it, so that the start of the page is a shorter task. */
export const prepare = (language: Language) => {
  formatsOf(language);
  collatorOf(language).compare('a', 'b');
  availableItems.peek();
};
