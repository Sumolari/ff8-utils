import { useEffect, useId, useRef, useState } from 'preact/hooks';
import {
  FIRST_PAGE,
  PAGES_OF,
  PATHS,
  type Page,
  SECTIONS,
  sectionOf,
} from '@/i18n/routes';
import styles from './breadcrumb.module.css';
import { usePage } from './messages-context';

interface Entry {
  text: string;
  href: string;
  current?: 'page' | 'true';
}

/** Each level shows the present entry, and a list to change it for a different one of that level. */
export function Breadcrumb({ page }: { page: Page }) {
  const { language, messages } = usePage();
  const { pages, sections, ui } = messages;
  const present = sectionOf(page);
  // The section "About" is only one page, so it has no second level.
  const hasPages = FIRST_PAGE[present] !== present;
  const levels: Entry[][] = [
    SECTIONS.map((section) => ({
      text: sections[section],
      href: PATHS[language][FIRST_PAGE[section]],
      current:
        section !== present ? undefined : hasPages ? 'true' : ('page' as const),
    })),
  ];
  if (hasPages)
    levels.push(
      PAGES_OF[present].map((name) => ({
        text: pages[name],
        href: PATHS[language][name],
        current: name === page ? 'page' : undefined,
      })),
    );
  return (
    <nav aria-label={ui.breadcrumb} class={styles.breadcrumb}>
      <ol>
        {levels.map((entries, depth) => (
          <Level key={depth ? present : 'sections'} entries={entries} />
        ))}
      </ol>
    </nav>
  );
}

function Level({ entries }: { entries: Entry[] }) {
  const [isOpen, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLLIElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const present = entries.find(({ current }) => current);

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = ({ target }: Event) => {
      if (!ref.current?.contains(target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [isOpen]);

  if (entries.length === 1)
    return (
      <li class={styles.level}>
        <span class={styles.only} aria-current="page">
          {present?.text}
        </span>
      </li>
    );
  return (
    <li
      ref={ref}
      class={styles.level}
      onKeyDown={({ key }) => {
        if (key !== 'Escape' || !isOpen) return;
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        class={styles.present}
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setOpen(!isOpen)}
      >
        <span>{present?.text}</span>
      </button>
      <ul id={id} class={styles.siblings} hidden={!isOpen}>
        {entries.map(({ text, href, current }) => (
          <li key={href}>
            <a
              href={href}
              aria-current={current}
              onClick={() => {
                setOpen(false);
                button.current?.focus();
              }}
            >
              {text}
            </a>
          </li>
        ))}
      </ul>
    </li>
  );
}
