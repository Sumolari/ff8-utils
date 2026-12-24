import { useEffect, useState } from 'preact/hooks';
import { pageTitle } from '@/i18n/format';
import type { Messages } from '@/i18n/messages';
import { type Language, type Page, pageAt } from '@/i18n/routes';
import { readHash } from '@/state/browser';
import { closeTemporary } from '@/state/store';

const isPlainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.defaultPrevented &&
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

/**
 * Changes the page without a new document, so the state stays and nothing loads.
 * The texts of the other language are not here: the browser loads its pages as usual.
 */
export const useNavigation = (
  firstPage: Page,
  language: Language,
  messages: Messages,
) => {
  const [page, setPage] = useState(firstPage);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const show = (next: Page, hash: string) => {
      closeTemporary();
      readHash(hash, next);
      setPage(next);
      document.title = pageTitle(messages, next);
      setAnnouncement(messages.pages[next]);
    };
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest('a');
      if (!link || link.target || !isPlainClick(event)) return;
      if (link.origin !== location.origin) return;
      const next = pageAt(language, link.pathname);
      if (!next) return;
      event.preventDefault();
      if (link.pathname !== location.pathname)
        history.pushState(null, '', link.pathname);
      show(next, link.hash);
      document.documentElement.scrollTop = 0;
    };
    const onPopState = () => {
      const next = pageAt(language, location.pathname);
      if (next) show(next, location.hash);
    };
    document.addEventListener('click', onClick);
    addEventListener('popstate', onPopState);
    return () => {
      document.removeEventListener('click', onClick);
      removeEventListener('popstate', onPopState);
    };
  }, [language, messages]);

  return { page, announcement };
};
