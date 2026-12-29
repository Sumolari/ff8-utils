import { addressOf } from '@/i18n/routes';
import { mentionOf } from '@/state/mentions';

/** The attribute of a link that names an entry but goes to its list. */
export const TO_LIST = { 'data-to-list': true };

/** The entry that a link names. */
export const mentionOfLink = (link: HTMLAnchorElement) => {
  if (link.target || 'toList' in link.dataset) return undefined;
  if (link.origin !== location.origin) return undefined;
  const address = addressOf(link.pathname);
  return address && mentionOf(address.page, link.hash);
};
