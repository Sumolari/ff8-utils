import { useId, useMemo, useState } from 'preact/hooks';
import { fill } from '@/i18n/format';
import type { Messages } from '@/i18n/messages';
import { type Language, PAGES, PATHS, sectionOf } from '@/i18n/routes';
import { CARDS } from '@/logic/cards';
import type { EnemyName } from '@/logic/enemies';
import {
  ABILITIES,
  abilityOf,
  type GfName,
  GUARDIAN_FORCES,
} from '@/logic/guardian-forces';
import { ITEMS, itemOf } from '@/logic/items';
import {
  highlightedPieces,
  type SearchEntry,
  type SearchResult,
  search,
} from '@/logic/search';
import { SHOPS } from '@/logic/shops';
import { ALL_SPELLS } from '@/logic/spells';
import { ZONES, zoneOf } from '@/logic/zones';
import {
  availableEnemies,
  isCardHidden,
  isGfHidden,
  isItemHidden,
  isShopHidden,
  isZoneHidden,
  searchOpen,
} from '@/state/store';
import { ABILITY_ICONS, GfThumbnail } from './ability-name';
import { CardPicture } from './card-picture';
import { Dialog } from './dialog';
import { CloseButton } from './dialog-window';
import { EnemyThumbnail } from './enemy-thumbnail';
import { ItemIcon } from './item-icon';
import { useMessages, usePage } from './messages-context';
import { ZoneThumbnail } from './place-name';
import styles from './search-dialog.module.css';
import { Window } from './window';

const MAX_RESULTS = 30;

/** The things that are not spoilers. */
interface Known {
  cards: typeof CARDS;
  enemyNames: EnemyName[];
  gfs: GfName[];
  items: typeof ITEMS;
  shops: typeof SHOPS;
  zones: typeof ZONES;
}

const entriesOf = (
  language: Language,
  messages: Messages,
  { cards, enemyNames, gfs, items, shops, zones }: Known,
): { pages: SearchEntry[]; all: SearchEntry[] } => {
  const { areas, enemies, pages, places, sections, spells } = messages;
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
      ...items.map(({ id }) => ({
        text: (messages.items as Record<string, string>)[id],
        place: sections.items,
        href: `${paths.itemList}#item-${id}`,
        item: id,
      })),
      ...ABILITIES.map(({ id }) => ({
        text: messages.abilities[id],
        place: pages.abilityList,
        href: `${paths.abilityList}#ability-${id}`,
        ability: id,
      })),
      ...gfs.map((gf) => ({
        text: messages.guardianForces[gf],
        place: sections.guardianForces,
        href: `${paths.gfList}#${gf}`,
        gf,
      })),
      ...cards.map(({ id }) => ({
        text: fill(messages.itemTexts.card, {
          name: (messages.cards as Record<string, string>)[id],
        }),
        place: sections.cards,
        href: `${paths.cardList}#card-${id}`,
        card: id,
      })),
      ...shops.map(({ id, number, zone }) => ({
        text: fill(messages.shopTexts.title, {
          name: messages.shops[id as keyof typeof messages.shops].name,
          area: areas[zoneOf(zone).area],
        }),
        place: pages.shopList,
        href: `${paths.shopList}#shop-${number}`,
        zone,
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
          cards={CARDS.filter(({ id }) => !isCardHidden(id))}
          enemyNames={availableEnemies.value}
          gfs={GUARDIAN_FORCES.map(({ id }) => id).filter(
            (id) => !isGfHidden(id),
          )}
          items={ITEMS.filter(({ id }) => !isItemHidden(id))}
          shops={SHOPS.filter((shop) => !isShopHidden(shop))}
          zones={ZONES.filter(({ id }) => !isZoneHidden(id))}
        />
      </Window>
    </Dialog>
  );
}

function Search({ cards, enemyNames, gfs, items, shops, zones }: Known) {
  const { language, messages } = usePage();
  const { ui } = messages;
  const id = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const entries = useMemo(
    () =>
      entriesOf(language, messages, {
        cards,
        enemyNames,
        gfs,
        items,
        shops,
        zones,
      }),
    [language, messages, cards, enemyNames, gfs, items, shops, zones],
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
    if (!results.length || event.isComposing) return;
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
        <CloseButton />
      </div>
      <div
        id={id}
        role="listbox"
        aria-label={ui.searchResults}
        class={styles.results}
      >
        {results.map(
          (
            {
              ability,
              card,
              enemy,
              gf,
              href,
              item,
              place,
              text,
              zone,
              ...result
            },
            index,
          ) => (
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
                {card !== undefined && <CardPicture id={card} />}
                {enemy && <EnemyThumbnail enemy={enemy} />}
                {ability !== undefined && (
                  <ItemIcon name={ABILITY_ICONS[abilityOf(ability).kind]} />
                )}
                {gf && <GfThumbnail name={gf} />}
                {item && <ItemIcon name={itemOf(item).kind} />}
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
          ),
        )}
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
