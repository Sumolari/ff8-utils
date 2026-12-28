import { useEffect, useMemo } from 'preact/hooks';
import type { Messages } from '@/i18n/messages';
import { type Language, PAGES, type Page } from '@/i18n/routes';
import { prepare } from '@/state/prepare';
import { App } from './app';
import { loadDialogs } from './late-dialogs';
import { loadPage } from './page-parts';

declare global {
  interface Window {
    /** The code of the first page. See integrations/start-directive.client.ts. */
    pageReady?: Promise<void>;
  }
}

interface Props {
  language: Language;
  page: Page;
  /** In JSON, because the browser reads it more quickly than an object in the format of Astro. */
  messages: string;
}

/** Loads the rest of the site one file after the other, so that the next pages open immediately. */
const loadRest = async () => {
  try {
    await loadDialogs();
    for (const page of PAGES) await loadPage(page);
  } catch {
    // This is not a problem: a link tries to load its page again.
  }
};

/** The rest must not delay the page, but the user can open a dialog before the pictures are complete. */
const loadRestLater = () => {
  if (document.readyState === 'complete') loadRest();
  else
    for (const event of ['load', 'pointerdown', 'keydown'])
      addEventListener(event, loadRest, { once: true });
};

if (typeof document !== 'undefined') {
  const { lang, dataset } = document.documentElement;
  // `client:start` waits for the page, and starts it in a later task than this one.
  window.pageReady = loadPage(dataset.page as Page);
  setTimeout(() => prepare(lang as Language));
}

/** The start of the site in the browser. */
export function Island({ language, page, messages }: Props) {
  const texts = useMemo((): Messages => JSON.parse(messages), [messages]);
  useEffect(loadRestLater, []);
  return <App language={language} page={page} messages={texts} />;
}
