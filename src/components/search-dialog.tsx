import { useId, useMemo, useState } from 'preact/hooks';
import { fill } from '@/i18n/format';
import type { Messages } from '@/i18n/messages';
import { type Language, PAGES, PATHS, sectionOf } from '@/i18n/routes';
import type { EnemyName } from '@/logic/enemies';
import {
  highlightedPieces,
  type SearchEntry,
  type SearchResult,
  search,
} from '@/logic/search';
import { ALL_SPELLS } from '@/logic/spells';
import { ZONES } from '@/logic/zones';
import { availableEnemies, isZoneHidden, searchOpen } from '@/state/store';
import { Dialog } from './dialog';
import { EnemyThumbnail } from './enemy-thumbnail';
import { useMessages, usePage } from './messages-context';
import { ZoneThumbnail } from './place-name';
import styles from './search-dialog.module.css';
import { Window } from './window';

const MAX_RESULTS = 30;

const entriesOf = (
  language: Language,
  { areas, enemies, pages, places, sections, spells }: Messages,
  enemyNames: EnemyName[],
  zones: typeof ZONES,
): { pages: SearchEntry[]; all: SearchEntry[] } => {
  const paths = PATHS[language];
  const pageEntries = PAGES.map((page) => ({
    text: pages[page],
    place: page === 'about' ? '' : sections[sectionOf(page)],
    href: paths[page],
  }));
  return {
    pages: pageEntries,
    all: [
      ...pageEntries,
      ...ALL_SPELLS.map((spell) => ({
        text: spells[spell],
        place: sections.spells,
        href: `${paths.spellList}#${spell}`,
      })),
      ...enemyNames.map((enemy) => ({
        text: enemies[enemy],
        place: sections.enemies,
        href: `${paths.enemyList}#${enemy}`,
        enemy,
      })),
      ...zones.map(({ area, id }) => ({
        text: (places as Record<string, string>)[id],
        place: areas[area],
        href: `${paths.zoneList}#zone-${id}`,
        zone: id,
      })),
    ],
  };
};

export function SearchDialog() {
  const { ui } = useMessages();
  return (
    <Dialog open={searchOpen} label={ui.search} class={styles.dialog}>
      <Window title={ui.search} class={styles.window}>
        <Search
          enemyNames={availableEnemies.value}
          zones={ZONES.filter(({ id }) => !isZoneHidden(id))}
        />
      </Window>
    </Dialog>
  );
}

interface SearchProps {
  enemyNames: EnemyName[];
  zones: typeof ZONES;
}

function Search({ enemyNames, zones }: SearchProps) {
  const { language, messages } = usePage();
  const { ui } = messages;
  const id = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const entries = useMemo(
    () => entriesOf(language, messages, enemyNames, zones),
    [language, messages, enemyNames, zones],
  );
  const hasQuery = query.trim() !== '';
  const results: (SearchEntry | SearchResult<SearchEntry>)[] = useMemo(
    () =>
      hasQuery
        ? search(entries.all, query).slice(0, MAX_RESULTS)
        : entries.pages,
    [entries, hasQuery, query],
  );
  const optionId = (index: number) => `${id}-${index}`;
  const optionAt = (index: number) => document.getElementById(optionId(index));

  const onKeyDown = (event: KeyboardEvent) => {
    if (!results.length) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      optionAt(active)?.click();
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (active + step + results.length) % results.length;
    setActive(next);
    optionAt(next)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <>
      <div class={styles.field}>
        <input
          type="search"
          // biome-ignore lint/a11y/noRedundantRoles: without a "list" element, the role is only "searchbox".
          role="combobox"
          list={undefined}
          aria-label={ui.searchHint}
          aria-expanded={results.length > 0}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={results.length ? optionId(active) : undefined}
          placeholder={ui.searchHint}
          autocomplete="off"
          autocapitalize="none"
          spellcheck={false}
          enterkeyhint="go"
          value={query}
          onInput={({ currentTarget }) => {
            setQuery(currentTarget.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          class="button"
          onClick={() => {
            searchOpen.value = false;
          }}
        >
          {ui.close}
        </button>
      </div>
      <div
        id={id}
        role="listbox"
        aria-label={ui.searchResults}
        class={styles.results}
      >
        {results.map(({ enemy, href, place, text, zone, ...result }, index) => (
          <a
            key={href}
            id={optionId(index)}
            href={href}
            role="option"
            tabIndex={-1}
            aria-selected={index === active}
            onPointerMove={() => setActive(index)}
          >
            <span class={styles.name}>
              {enemy && <EnemyThumbnail enemy={enemy} />}
              {zone !== undefined && <ZoneThumbnail zone={zone} />}
              <span>
                {'matches' in result ? (
                  <Highlighted text={text} matches={result.matches} />
                ) : (
                  text
                )}
              </span>
            </span>
            <span class={styles.place}>{place}</span>
          </a>
        ))}
      </div>
      <p role="status" class={results.length ? styles.count : styles.noResults}>
        {hasQuery &&
          (results.length
            ? fill(ui.searchCount, { count: results.length })
            : fill(ui.noResults, { query: query.trim() }))}
      </p>
    </>
  );
}

function Highlighted({
  text,
  matches,
}: {
  text: string;
  matches: Set<number>;
}) {
  return (
    <>
      {highlightedPieces(text, matches).map(
        ({ start, text: piece, isMatch }) =>
          isMatch ? <mark key={start}>{piece}</mark> : piece,
      )}
    </>
  );
}
