import { useEffect, useMemo } from 'preact/hooks';
import type { Messages } from '@/i18n/messages';
import type { Language, Page } from '@/i18n/routes';
import { connectBrowser } from '@/state/browser';
import {
  cancelMove,
  enemyDetail,
  openSearch,
  spellDetail,
} from '@/state/store';
import { AboutPage } from './about-page';
import styles from './app.module.css';
import { BestPage } from './best-page';
import { BuilderPage } from './builder-page';
import { DetailSheet } from './detail-sheet';
import { EnemyListPage } from './enemy-list-page';
import { EnemyModelDialog } from './enemy-model';
import { EnemyDetails } from './enemy-panel';
import { PageContext } from './messages-context';
import { SearchDialog } from './search-dialog';
import { SettingsDialog } from './settings-dialog';
import { PhoneMenu, SiteHeader } from './site-header';
import { SpellListPage } from './spell-list-page';
import { SpellDetails } from './spell-panel';
import { StoryPicker } from './story-picker';
import { useNavigation } from './use-navigation';

const CONTENT = {
  builder: BuilderPage,
  spellList: SpellListPage,
  best: BestPage,
  enemyList: EnemyListPage,
  about: AboutPage,
};

const isSearchShortcut = (event: KeyboardEvent) =>
  event.metaKey || event.ctrlKey
    ? event.key.toLowerCase() === 'k' && !event.shiftKey && !event.altKey
    : event.key === '/' && !(event.target instanceof HTMLInputElement);

interface Props {
  language: Language;
  page: Page;
  messages: Messages;
}

export function App({ language, page: firstPage, messages }: Props) {
  const { page, announcement } = useNavigation(firstPage, language, messages);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the first page has the link.
  useEffect(() => connectBrowser(firstPage), []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancelMove();
      if (!isSearchShortcut(event)) return;
      event.preventDefault();
      openSearch();
    };
    addEventListener('keydown', onKeyDown);
    return () => removeEventListener('keydown', onKeyDown);
  }, []);

  const texts = useMemo(() => ({ language, messages }), [language, messages]);
  const Content = CONTENT[page];
  return (
    <PageContext.Provider value={texts}>
      <div class={styles.app} data-page={page}>
        <SiteHeader page={page} />
        <Content />
      </div>
      <PhoneMenu page={page} />
      <SettingsDialog />
      <StoryPicker />
      <SearchDialog />
      <DetailSheet detail={spellDetail} title={messages.ui.spell}>
        {(spell) => <SpellDetails spell={spell} />}
      </DetailSheet>
      <DetailSheet detail={enemyDetail} title={messages.ui.enemy}>
        {(enemy) => <EnemyDetails enemy={enemy} />}
      </DetailSheet>
      <EnemyModelDialog />
      <p aria-live="polite" class={styles.announcement}>
        {announcement}
      </p>
    </PageContext.Provider>
  );
}
