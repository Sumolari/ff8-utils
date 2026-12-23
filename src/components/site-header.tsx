import { LANGUAGES, PAGES, PATHS, type Page } from '@/i18n/routes';
import { filterOpen, menuOpen } from '@/state/store';
import { Dialog } from './dialog';
import { usePage } from './messages-context';
import styles from './site-header.module.css';
import { SpellCount } from './spell-filter';
import { Window } from './window';

const openFilter = () => {
  menuOpen.value = false;
  filterOpen.value = true;
};

export function SiteHeader({ page }: { page: Page }) {
  const { site, pages, ui } = usePage().messages;
  return (
    <header class={styles.header}>
      <span class={styles.site}>{site.title}</span>
      <h1 class={styles.heading}>{pages[page]}</h1>
      <nav aria-label={site.title} class={styles.nav}>
        <PageLinks page={page} />
      </nav>
      <div class={styles.tools}>
        <button type="button" class="button" onClick={openFilter}>
          <span class={styles.longText}>{ui.filter}</span>
          <span class={styles.shortText}>{ui.filterShort}</span> <SpellCount />
        </button>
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

function PageLinks({ page }: { page: Page }) {
  const { language, messages } = usePage();
  return (
    <>
      {PAGES.map((name) => (
        <a
          key={name}
          href={PATHS[language][name]}
          aria-current={name === page ? 'page' : undefined}
        >
          {messages.pages[name]}
        </a>
      ))}
    </>
  );
}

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
          data-astro-prefetch="hover"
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
    <Dialog open={menuOpen} label={ui.menu} class="sheet">
      <Window title={ui.menu} class={styles.menu}>
        <nav aria-label={ui.menu} class={styles.menuLinks}>
          <PageLinks page={page} />
        </nav>
        <button type="button" class={styles.menuFilter} onClick={openFilter}>
          {ui.filter} <SpellCount />
        </button>
        <LanguageLinks page={page} />
        <button
          type="button"
          class="button"
          onClick={() => {
            menuOpen.value = false;
          }}
        >
          {ui.close}
        </button>
      </Window>
    </Dialog>
  );
}
