import { useId } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { byKind, ITEMS, isSold } from '@/logic/items';
import {
  type Shop,
  STOCK_GROUPS,
  shopOfGroup,
  stockEntry,
} from '@/logic/shops';
import { zoneOf } from '@/logic/zones';
import {
  isItemHidden,
  isShopHidden,
  layout,
  revealSecret,
  shopDetail,
  storyPoint,
} from '@/state/store';
import { InfoTip } from './info-tip';
import { ItemIcon } from './item-icon';
import { useItemName } from './item-name';
import { useShopTexts } from './item-panel';
import { useFormats, useMessages, usePage } from './messages-context';
import tableStyles from './places-table.module.css';
import { HiddenName, Secret } from './secret';
import styles from './shop-matrix-page.module.css';
import { ShopPanel } from './shop-panel';
import pageStyles from './table-page.module.css';
import { Window } from './window';

const GROUPS = byKind(ITEMS.filter(({ id }) => isSold(id)));

export function ShopMatrixPage() {
  const { pages, shopTexts } = useMessages();
  return (
    <main class={pageStyles.page} data-details="long">
      <Window title={pages.shopMatrix} class={pageStyles.list}>
        <p class={styles.legend}>
          <span>
            <i class={styles.sold} /> {shopTexts.always}
          </span>
          <span>
            <i class={styles.rare} /> {shopTexts.onlyFamiliar}
          </span>
        </p>
        <Matrix />
      </Window>
      <Window title={shopTexts.shop} class={pageStyles.panel}>
        <ShopPanel />
      </Window>
    </main>
  );
}

/** One line for each item, and one column for each different stock. */
function Matrix() {
  const { language, messages } = usePage();
  const { itemTexts, shopTexts } = messages;
  const { formatNumber } = useFormats();
  const nameOf = useItemName();
  const shown = shopDetail.shown.value;
  const isShown = (shops: Shop[]) =>
    shops.some(({ number }) => number === shown);
  return (
    <section
      class={`${tableStyles.scroller} ${styles.scroller}`}
      data-scroll="y"
      aria-label={shopTexts.forSale}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls this area.
      tabIndex={0}
    >
      <table class={`${tableStyles.table} ${styles.table}`}>
        <thead>
          <tr>
            <th scope="col">{itemTexts.item}</th>
            <th scope="col">{shopTexts.price}</th>
            {STOCK_GROUPS.map((shops) => (
              <ColumnTitle
                key={shops[0].id}
                shops={shops}
                isShown={isShown(shops)}
              />
            ))}
          </tr>
        </thead>
        {GROUPS.map(({ kind, entries }) => (
          <tbody key={kind}>
            <tr class={tableStyles.area}>
              <th scope="rowgroup" colSpan={STOCK_GROUPS.length + 2}>
                <span>
                  {itemTexts.kinds[kind]} <small>{entries.length}</small>
                </span>
              </th>
            </tr>
            {entries.map(({ id, price }) => (
              <tr key={id} class={styles.row}>
                <th scope="row">
                  <span class={styles.item}>
                    <ItemIcon name={kind} />
                    <Secret
                      isHidden={isItemHidden(id)}
                      label={itemTexts.hidden.item}
                      onReveal={() => revealSecret('item', id)}
                    >
                      <a href={`${PATHS[language].itemList}#item-${id}`}>
                        {nameOf(id)}
                      </a>
                    </Secret>
                  </span>
                </th>
                <td>{fill(itemTexts.gil, { amount: formatNumber(price) })}</td>
                {STOCK_GROUPS.map((shops) => (
                  <td
                    key={shops[0].id}
                    data-shown={isShown(shops) || undefined}
                  >
                    <Mark entry={stockEntry(shops[0], id)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </section>
  );
}

function Mark({ entry }: { entry: ReturnType<typeof stockEntry> }) {
  const { shopTexts } = useMessages();
  const id = useId();
  if (!entry) return null;
  if (!entry.isRare)
    return <i role="img" aria-label={shopTexts.always} class={styles.sold} />;
  return (
    <InfoTip
      id={id}
      label={shopTexts.onlyFamiliar}
      text={shopTexts.withFamiliar}
      class={styles.rareButton}
    />
  );
}

function ColumnTitle({ shops, isShown }: { shops: Shop[]; isShown: boolean }) {
  const { areas, itemTexts } = useMessages();
  const textsOf = useShopTexts();
  const shop = shopOfGroup(shops, storyPoint.value);
  const { number, zone } = shop;
  const isLocked = shops.some(
    (other) => other.number === shopDetail.locked.value,
  );
  return (
    <th scope="col" data-shown={isShown || undefined} class={styles.shop}>
      <button
        type="button"
        aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        onClick={() => {
          if (isLocked) shopDetail.unlock();
          else shopDetail.lock(number);
        }}
        onPointerEnter={({ pointerType }) => {
          if (pointerType === 'mouse') shopDetail.preview(number);
        }}
      >
        <span>
          {isShopHidden(shop) ? (
            <HiddenName label={itemTexts.hidden.shop} />
          ) : (
            (textsOf(shops[0]).column ?? areas[zoneOf(zone).area])
          )}
        </span>
      </button>
    </th>
  );
}
