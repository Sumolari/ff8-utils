import { useEffect, useMemo } from 'preact/hooks';
import type { Messages } from '@/i18n/messages';
import type { Language, Page } from '@/i18n/routes';
import { connectBrowser } from '@/state/browser';
import { cancelMove, openSearch } from '@/state/store';
import { storyQuestionShown } from '@/state/story-question';
import styles from './app.module.css';
import { LateDialogs } from './late-dialogs';
import { PageContext } from './messages-context';
import { partsOf } from './page-parts';
import { PhoneMenu, SiteHeader } from './site-header';
import { useNavigation } from './use-navigation';
import { useTextSelection } from './use-text-selection';

const isSearchShortcut = (event: KeyboardEvent) =>
  event.metaKey || event.ctrlKey
    ? event.key.toLowerCase() === 'k' && !event.shiftKey && !event.altKey
    : event.key === '/' && !(event.target instanceof HTMLInputElement);

interface Props {
  language: Language;
  page: Page;
  messages: Messages;
}

export function App(first: Props) {
  const { page, language, messages, announcement } = useNavigation(first);
  useTextSelection();
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the first page has the link.
  useEffect(() => connectBrowser(first.page), []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancelMove();
      if (!isSearchShortcut(event) || storyQuestionShown.value) return;
      event.preventDefault();
      openSearch();
    };
    addEventListener('keydown', onKeyDown);
    return () => removeEventListener('keydown', onKeyDown);
  }, []);

  const texts = useMemo(() => ({ language, messages }), [language, messages]);
  const { Content, Details } = partsOf(page);
  return (
    <PageContext.Provider value={texts}>
      <div class={styles.app} data-page={page}>
        <SiteHeader page={page} />
        <Content />
      </div>
      <PhoneMenu page={page} />
      {Details && <Details />}
      <LateDialogs />
      <p aria-live="polite" class={styles.announcement}>
        {announcement}
      </p>
    </PageContext.Provider>
  );
}
