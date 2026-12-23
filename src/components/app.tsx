import { useEffect, useMemo } from 'preact/hooks';
import type { Messages } from '@/i18n/messages';
import type { Language, Page } from '@/i18n/routes';
import { connectBrowser } from '@/state/browser';
import { cancelMove, detailOpen, detailSpell } from '@/state/store';
import { AboutPage } from './about-page';
import { AllPage } from './all-page';
import styles from './app.module.css';
import { BestPage } from './best-page';
import { BuilderPage } from './builder-page';
import { Dialog } from './dialog';
import { PageContext, useMessages } from './messages-context';
import { PhoneMenu, SiteHeader } from './site-header';
import { SpellFilter } from './spell-filter';
import { SpellDetails } from './spell-panel';
import { useNavigation } from './use-navigation';
import { Window } from './window';

const CONTENT = {
  builder: BuilderPage,
  all: AllPage,
  best: BestPage,
  about: AboutPage,
};

interface Props {
  language: Language;
  page: Page;
  messages: Messages;
}

export function App({ language, page: firstPage, messages }: Props) {
  const { page, announcement } = useNavigation(firstPage, language, messages);
  useEffect(connectBrowser, []);
  useEffect(() => {
    const onKeyDown = ({ key }: KeyboardEvent) => {
      if (key === 'Escape') cancelMove();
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
      <SpellFilter />
      <PhoneMenu page={page} />
      <SpellSheet />
      <p aria-live="polite" class={styles.announcement}>
        {announcement}
      </p>
    </PageContext.Provider>
  );
}

/** The details of a spell on the phone. */
function SpellSheet() {
  const { ui } = useMessages();
  const spell = detailSpell.value;
  if (!spell) return null;
  return (
    <Dialog open={detailOpen} label={ui.spell} class="sheet">
      <Window title={ui.spell} class={styles.sheetWindow}>
        <SpellDetails spell={spell} />
        <button
          type="button"
          class="button"
          onClick={() => {
            detailOpen.value = false;
          }}
        >
          {ui.close}
        </button>
      </Window>
    </Dialog>
  );
}
