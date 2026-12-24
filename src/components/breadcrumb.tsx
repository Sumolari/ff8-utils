import type { RefObject } from 'preact';
import { useCallback, useEffect, useId, useRef, useState } from 'preact/hooks';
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
  current?: 'page' | 'true';
  /** An entry has a link, or entries of the next level. */
  href?: string;
  children?: Entry[];
}

/** The list of a level, and the entry of that list that shows its children. */
interface Opened {
  depth: number;
  entry?: string;
}

/**
 * Each level shows the present entry, and a list to change it for a different one of that level.
 * The mouse shows a list while it is over the level, and a click locks the list.
 */
export function Breadcrumb({ page }: { page: Page }) {
  const { language, messages } = usePage();
  const { pages, sections, ui } = messages;
  const [locked, setLocked] = useState<Opened | null>(null);
  const [pointed, setPointed] = useState<Opened | null>(null);
  const ref = useRef<HTMLElement>(null);
  const shown = locked ?? pointed;
  const lockedDepth = locked?.depth;
  const isOpen = shown !== null;

  const close = useCallback(() => {
    setLocked(null);
    setPointed(null);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = ({ target }: Event) => {
      const level = (target as Element).closest?.('[data-depth]');
      const isInside =
        ref.current?.contains(level ?? null) &&
        level?.getAttribute('data-depth') === String(lockedDepth);
      if (!isInside) setLocked(null);
    };
    const closeWithKey = ({ key }: KeyboardEvent) => {
      if (key !== 'Escape') return;
      const level = document.activeElement?.closest('[data-depth]');
      if (ref.current?.contains(level ?? null))
        level?.querySelector('button')?.focus();
      close();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', closeWithKey);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', closeWithKey);
    };
  }, [isOpen, lockedDepth, close]);

  const present = sectionOf(page);
  const pagesOf = (
    section: typeof present,
    current: Entry['current'],
  ): Entry[] =>
    PAGES_OF[section].map((name) => ({
      text: pages[name],
      href: PATHS[language][name],
      current: name === page ? current : undefined,
    }));
  // The section "About" is only one page, so it has no second level.
  const hasPages = (section: typeof present) => FIRST_PAGE[section] !== section;
  const levels: Entry[][] = [
    SECTIONS.map((section) =>
      hasPages(section)
        ? {
            text: sections[section],
            children: pagesOf(section, 'true'),
            current: section === present ? 'true' : undefined,
          }
        : {
            text: sections[section],
            href: PATHS[language][FIRST_PAGE[section]],
            current: section === present ? 'page' : undefined,
          },
    ),
  ];
  if (hasPages(present)) levels.push(pagesOf(present, 'page'));

  return (
    <nav ref={ref} aria-label={ui.breadcrumb} class={styles.breadcrumb}>
      <ol>
        {levels.map((entries, depth) => (
          <Level
            key={depth ? present : 'sections'}
            depth={depth}
            entries={entries}
            shown={shown?.depth === depth ? shown : null}
            pointed={pointed?.depth === depth ? pointed : null}
            locked={locked?.depth === depth ? locked : null}
            onPoint={setPointed}
            onLock={setLocked}
            onSelect={close}
          />
        ))}
      </ol>
    </nav>
  );
}

interface LevelProps {
  depth: number;
  entries: Entry[];
  shown: Opened | null;
  pointed: Opened | null;
  locked: Opened | null;
  onPoint: (opened: Opened | null) => void;
  onLock: (opened: Opened | null) => void;
  onSelect: () => void;
}

const withMouse =
  (action: () => void) =>
  ({ pointerType }: PointerEvent) => {
    if (pointerType === 'mouse') action();
  };

function Level({
  depth,
  entries,
  shown,
  pointed,
  locked,
  onPoint,
  onLock,
  onSelect,
}: LevelProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const present = entries.find(({ current }) => current);

  if (entries.length === 1)
    return (
      <li class={styles.level}>
        <span class={styles.only} aria-current="page">
          {present?.text}
        </span>
      </li>
    );
  const openEntry = locked?.entry ?? pointed?.entry;
  return (
    <li
      class={styles.level}
      data-depth={depth}
      onPointerEnter={withMouse(() => onPoint({ depth }))}
      onPointerLeave={withMouse(() => onPoint(null))}
    >
      <button
        ref={button}
        type="button"
        class={styles.present}
        aria-expanded={shown !== null}
        aria-controls={id}
        onClick={() => onLock(locked ? null : { depth })}
      >
        <span>{present?.text}</span>
      </button>
      <ul
        id={id}
        class={styles.entries}
        data-locked={locked !== null || undefined}
        hidden={!shown}
      >
        {entries.map((entry) => (
          <li
            key={entry.text}
            onPointerEnter={withMouse(() =>
              onPoint({ depth, entry: entry.children && entry.text }),
            )}
          >
            {entry.children ? (
              <Parent
                entry={entry}
                isOpen={openEntry === entry.text}
                isLocked={locked?.entry === entry.text}
                onLock={(isLocked) =>
                  onLock({ depth, entry: isLocked ? entry.text : undefined })
                }
                onSelect={onSelect}
                opener={button}
              />
            ) : (
              <EntryLink entry={entry} onSelect={onSelect} opener={button} />
            )}
          </li>
        ))}
      </ul>
    </li>
  );
}

interface EntryProps {
  entry: Entry;
  onSelect: () => void;
  /** The button that gets the focus when the list closes. */
  opener: RefObject<HTMLButtonElement | null>;
}

interface ParentProps extends EntryProps {
  isOpen: boolean;
  isLocked: boolean;
  onLock: (isLocked: boolean) => void;
}

/** An entry that shows its children in a block at its right. */
function Parent({ entry, isOpen, isLocked, onLock, ...link }: ParentProps) {
  const id = useId();
  return (
    <>
      <button
        type="button"
        class={styles.parent}
        aria-current={entry.current}
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => onLock(!isLocked)}
      >
        {entry.text}
      </button>
      <ul
        id={id}
        class={`${styles.entries} ${styles.children}`}
        data-locked={isLocked || undefined}
        hidden={!isOpen}
      >
        {entry.children?.map((child) => (
          <li key={child.text}>
            <EntryLink entry={child} {...link} />
          </li>
        ))}
      </ul>
    </>
  );
}

function EntryLink({
  entry: { text, href, current },
  onSelect,
  opener,
}: EntryProps) {
  return (
    <a
      href={href}
      aria-current={current}
      onClick={() => {
        onSelect();
        opener.current?.focus();
      }}
    >
      {text}
    </a>
  );
}
