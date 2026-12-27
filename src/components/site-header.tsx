import { loadMessages } from '@/i18n/load-messages';
import {
  LANGUAGES,
  type Language,
  PATHS,
  type Page,
  sectionOf,
} from '@/i18n/routes';
import { menuOpen, openSearch, settingsOpen } from '@/state/store';
import { Breadcrumb } from './breadcrumb';
import { DialogActions, DialogWindow } from './dialog-window';
import { usePage } from './messages-context';
import styles from './site-header.module.css';

const openSettings = () => {
  menuOpen.value = false;
  settingsOpen.value = true;
};

const hasSettings = (page: Page) => sectionOf(page) !== 'about';

export function SiteHeader({ page }: { page: Page }) {
  const { site, pages, ui } = usePage().messages;
  return (
    <header class={styles.header}>
      <span class={styles.site}>{site.title}</span>
      <h1 class={styles.heading}>{pages[page]}</h1>
      <Breadcrumb page={page} />
      <button
        type="button"
        class={`button ${styles.search}`}
        aria-haspopup="dialog"
        aria-keyshortcuts="/ Control+K Meta+K"
        onClick={openSearch}
      >
        <span>{ui.search}</span>
      </button>
      <div class={styles.tools}>
        {hasSettings(page) && (
          <button type="button" class="button" onClick={openSettings}>
            {ui.settings}
          </button>
        )}
        <LanguageLinks page={page} short />
      </div>
      <button
        type="button"
        class={styles.menuButton}
        aria-haspopup="dialog"
        onClick={() => {
          menuOpen.value = true;
        }}
      >
        {ui.menu}
      </button>
    </header>
  );
}

/** Gets the texts early. After a failure, the click tries again. */
const prepare = (language: Language) => {
  loadMessages(language).catch(() => {});
};

function LanguageLinks({ page, short }: { page: Page; short?: boolean }) {
  const { language, messages } = usePage();
  return (
    <nav aria-label={messages.ui.language} class={styles.languages}>
      {LANGUAGES.map((other) => (
        <a
          key={other}
          href={PATHS[other][page]}
          lang={other}
          hreflang={other}
          onPointerEnter={() => prepare(other)}
          onFocus={() => prepare(other)}
          title={messages.languages[other]}
          aria-current={other === language ? 'true' : undefined}
        >
          {short ? other : messages.languages[other]}
        </a>
      ))}
    </nav>
  );
}

export function PhoneMenu({ page }: { page: Page }) {
  const { ui } = usePage().messages;
  return (
    <DialogWindow open={menuOpen} title={ui.menu} class={styles.menu}>
      {hasSettings(page) && (
        <button
          type="button"
          class={styles.menuSettings}
          onClick={openSettings}
        >
          {ui.settings}
        </button>
      )}
      <LanguageLinks page={page} />
      <DialogActions />
    </DialogWindow>
  );
}
