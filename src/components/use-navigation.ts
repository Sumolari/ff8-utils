import { batch } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { pageTitle } from '@/i18n/format';
import { loadMessages } from '@/i18n/load-messages';
import type { Messages } from '@/i18n/messages';
import { type Address, addressOf } from '@/i18n/routes';
import { selectEdition } from '@/logic/edition';
import { readHash } from '@/state/browser';
import { mentionOpen, openMention } from '@/state/mentions';
import {
  isPlaceInPage,
  recordScroll,
  restoreScroll,
} from '@/state/place-in-page';
import { recorded, recordPage, restoreSelection } from '@/state/selection';
import { closeTemporary, menuOpen } from '@/state/store';
import { loadDialogs } from './late-dialogs';
import { mentionOfLink } from './mention-link';
import { isPageLoaded, loadPage } from './page-parts';

const isPlainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.defaultPrevented &&
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

/** The browser itself goes to a place of the present page. */
const isInThisPage = ({ hash, pathname }: HTMLAnchorElement) =>
  pathname === location.pathname && isPlaceInPage(hash);

interface Shown extends Address {
  messages: Messages;
}

/**
 * Changes the page and the language without a new document, so the state stays. The document has the texts of
 * its first language and the code of its first page, and the browser gets the other ones if it needs them.
 * A link to an entry of a different page opens a dialog, so that the reader stays at the same place.
 */
export const useNavigation = (first: Shown) => {
  const [shown, setShown] = useState(() => {
    selectEdition(first.messages.edition);
    return first;
  });
  const [announcement, setAnnouncement] = useState('');
  const current = useRef(first);

  useEffect(() => {
    const show = (next: Shown, hash: string) => {
      const { page, messages, language } = next;
      const before = current.current;
      const isOnlyLanguage =
        language !== before.language && page === before.page && !hash;
      batch(() => {
        selectEdition(messages.edition);
        if (isOnlyLanguage) menuOpen.value = false;
        else closeTemporary();
        restoreSelection(page);
        readHash(hash, page);
        recordPage(page);
      });
      setAnnouncement(
        isOnlyLanguage ? messages.languages[language] : messages.pages[page],
      );
      current.current = next;
      setShown(next);
      document.documentElement.lang = language;
      document.title = pageTitle(messages, page);
    };

    /** The user can select a different page before the files arrive. */
    let request = 0;
    const open = async (
      address: Address,
      { hash, href }: Pick<Location, 'hash' | 'href'>,
      onShow: () => void,
    ) => {
      request += 1;
      const own = request;
      const { language, messages } = current.current;
      const isLanguageLoaded = address.language === language;
      if (isLanguageLoaded && isPageLoaded(address.page)) {
        onShow();
        show({ ...address, messages }, hash);
        return;
      }
      try {
        const [loaded] = await Promise.all([
          isLanguageLoaded ? messages : loadMessages(address.language),
          loadPage(address.page),
        ]);
        if (own !== request) return;
        onShow();
        show({ ...address, messages: loaded }, hash);
      } catch {
        if (own === request) location.assign(href);
      }
    };

    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest('a');
      if (!link || link.target || !isPlainClick(event)) return;
      if (link.origin !== location.origin) return;
      const next = addressOf(link.pathname);
      if (!next) return;
      const mention = mentionOfLink(link);
      if (!mention && isInThisPage(link)) {
        recordScroll();
        return;
      }
      event.preventDefault();
      const isOfOtherPage = next.page !== current.current.page;
      if (mention && (isOfOtherPage || mentionOpen.value)) {
        openMention(mention, Boolean(link.closest('[data-mention]')));
        loadDialogs().catch(() => location.assign(link.href));
        return;
      }
      const isLanguage = Boolean(link.hreflang);
      if (isLanguage && next.language === current.current.language) return;
      open(next, link, () => {
        if (link.pathname !== location.pathname)
          history.pushState(null, '', link.pathname);
        if (!isLanguage) document.documentElement.scrollTop = 0;
      });
    };
    const onPopState = () => {
      const next = addressOf(location.pathname);
      if (!next) return;
      // The user can also write a different entry in the address.
      const hash = recorded() ? '' : location.hash;
      open(next, { hash, href: location.href }, restoreScroll);
    };
    document.addEventListener('click', onClick);
    addEventListener('popstate', onPopState);
    return () => {
      document.removeEventListener('click', onClick);
      removeEventListener('popstate', onPopState);
    };
  }, []);

  return { ...shown, announcement };
};
