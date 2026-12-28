import { useComputed } from '@preact/signals';
import { fill } from '@/i18n/format';
import {
  CARD_LEVELS,
  CARD_SOURCES,
  CARD_VIEWS,
  type Card,
  cardsAt,
  isUnique,
  kindOfLevel,
  totalOf,
} from '@/logic/cards';
import { SOURCES_OF_CARDS } from '@/logic/cards.build';
import { ElementalStat } from '@/models/stat';
import {
  cardDetail,
  cardView,
  isCardHidden,
  layout,
  selectedView,
  storyPoint,
} from '@/state/store';
import { Album, AlbumGroup, CardTile } from './card-album';
import { CardValues, sideText } from './card-face';
import styles from './card-list-page.module.css';
import { CardPanel } from './card-panel';
import { CardPicture } from './card-picture';
import { EffectIcon } from './effect-icons';
import { HoverTip } from './hover-tip';
import { ItemIcon } from './item-icon';
import itemStyles from './item-list-page.module.css';
import { useCardName } from './item-name';
import { useMessages } from './messages-context';
import tableStyles from './places-table.module.css';
import { HiddenName } from './secret';
import pageStyles from './table-page.module.css';
import { useRevealLocked } from './use-reveal-locked';
import { Window } from './window';

export function CardListPage() {
  const { cardTexts, pages } = useMessages();
  const view = cardView.value;
  return (
    <main class={pageStyles.page} data-details="long">
      <Window title={pages.cardList} class={pageStyles.list}>
        {/* biome-ignore lint/a11y/useSemanticElements: the group is not a part of a form. */}
        <div
          role="group"
          aria-label={cardTexts.view}
          class={`${tableStyles.tabs} ${styles.views}`}
        >
          {CARD_VIEWS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === view}
              onClick={() => {
                selectedView.value = name;
              }}
            >
              {cardTexts.views[name]}
            </button>
          ))}
        </div>
        <div key={view} class={tableStyles.scroller} data-scroll="y">
          {view === 'table' ? <CardTable /> : <CardAlbum />}
        </div>
      </Window>
      <Window title={cardTexts.card} class={pageStyles.panel}>
        <CardPanel />
      </Window>
    </main>
  );
}

const useSelection = (id: number) => ({
  isSelected: useComputed(() => cardDetail.shown.value === id).value,
  isLocked: useComputed(() => cardDetail.locked.value === id).value,
});

const previewWith =
  (id: number) =>
  ({ pointerType }: PointerEvent) => {
    if (pointerType === 'mouse') cardDetail.preview(id);
  };

function CardAlbum() {
  const { cardTexts } = useMessages();
  const ref = useRevealLocked<number, HTMLDivElement>(cardDetail);
  const available = cardsAt(storyPoint.value);
  return (
    <Album albumRef={ref}>
      {CARD_LEVELS.map(([level, cards]) => (
        <AlbumGroup
          key={level}
          title={fill(cardTexts.level, { level })}
          note={cardTexts.groups[kindOfLevel(level)]}
        >
          {cards.map(({ id }) => (
            <AlbumEntry key={id} id={id} isAvailable={available.has(id)} />
          ))}
        </AlbumGroup>
      ))}
    </Album>
  );
}

function AlbumEntry({ id, isAvailable }: { id: number; isAvailable: boolean }) {
  const { isLocked, isSelected } = useSelection(id);
  const isHidden = isCardHidden(id);
  return (
    <li>
      <button
        type="button"
        data-name={id}
        data-dim={(!isAvailable && !isHidden) || undefined}
        data-selected={isSelected || undefined}
        aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        onClick={() => cardDetail.toggleLock(id)}
        onPointerEnter={previewWith(id)}
      >
        <CardTile id={id} isHidden={isHidden} />
      </button>
    </li>
  );
}

const COLUMNS = ['values', 'total', 'element', 'ways', 'times'] as const;

function CardTable() {
  const { cardTexts } = useMessages();
  const ref = useRevealLocked<number, HTMLTableElement>(cardDetail);
  const available = cardsAt(storyPoint.value);
  return (
    <table ref={ref} class={`${tableStyles.table} ${styles.table}`}>
      <thead>
        <tr>
          <th scope="col">{cardTexts.card}</th>
          {COLUMNS.map((column) => (
            <th key={column} scope="col">
              {cardTexts.columns[column]}
            </th>
          ))}
        </tr>
      </thead>
      {CARD_LEVELS.map(([level, cards]) => (
        <tbody key={level}>
          <tr class={tableStyles.area}>
            <th scope="rowgroup" colSpan={COLUMNS.length + 1}>
              {fill(cardTexts.level, { level })} <small>{cards.length}</small>
            </th>
          </tr>
          {cards.map((card) => (
            <CardRow
              key={card.id}
              card={card}
              isAvailable={available.has(card.id)}
            />
          ))}
        </tbody>
      ))}
    </table>
  );
}

function CardRow({ card, isAvailable }: { card: Card; isAvailable: boolean }) {
  const { cardTexts, effects, itemTexts } = useMessages();
  const nameOf = useCardName();
  const { element, id, values } = card;
  const { isLocked, isSelected } = useSelection(id);
  const isHidden = isCardHidden(id);
  const sources = SOURCES_OF_CARDS[id];
  const [top, left, right, bottom] = values.map(sideText);
  return (
    <tr
      data-name={id}
      data-dim={!isAvailable || undefined}
      data-selected={isSelected || undefined}
      onClick={() => cardDetail.toggleLock(id)}
      onPointerEnter={previewWith(id)}
    >
      <th scope="row">
        <button
          type="button"
          aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        >
          <CardPicture id={id} isHidden={isHidden} />
          <span>
            {isHidden ? (
              <HiddenName label={itemTexts.hidden.card} />
            ) : (
              nameOf(id)
            )}
          </span>
        </button>
      </th>
      <td data-column="values">
        {isHidden ? (
          '–'
        ) : (
          <>
            <span class="visually-hidden">
              {fill(cardTexts.values, { top, left, right, bottom })}
            </span>
            <span aria-hidden="true">
              <CardValues values={values} />
            </span>
          </>
        )}
      </td>
      <td data-column="total">{isHidden ? '–' : totalOf(card)}</td>
      <td data-column="element">
        {element && !isHidden ? (
          <span>
            <EffectIcon effect={element} stat={ElementalStat.atk} />
            {effects[element]}
          </span>
        ) : (
          '–'
        )}
      </td>
      <td data-column="ways">
        {!isHidden && (
          <span class={itemStyles.ways}>
            {CARD_SOURCES.map((source) =>
              sources.includes(source) ? (
                <HoverTip key={source} text={cardTexts.sources[source]}>
                  <ItemIcon name={source} />
                </HoverTip>
              ) : (
                <i key={source} />
              ),
            )}
          </span>
        )}
      </td>
      <td data-column="times">
        {isUnique(id) ? cardTexts.once : cardTexts.noLimit}
      </td>
    </tr>
  );
}
