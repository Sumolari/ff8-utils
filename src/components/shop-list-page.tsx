import { useComputed } from '@preact/signals';
import {
  filterShops,
  SHOP_FILTERS,
  type Shop,
  stateOfShop,
} from '@/logic/shops';
import { byArea, zoneOf } from '@/logic/zones';
import {
  isShopHidden,
  layout,
  linkedWeapon,
  shopDetail,
  shopFilter,
  storyPoint,
} from '@/state/store';
import { FilterTabs } from './filter-tabs';
import { useShopTexts } from './item-panel';
import { useMessages } from './messages-context';
import { AreaLabel, PlaceLabel, ZoneThumbnail } from './place-name';
import tableStyles from './places-table.module.css';
import { HiddenName } from './secret';
import styles from './shop-list-page.module.css';
import { ShopPanel, useStockText } from './shop-panel';
import pageStyles from './table-page.module.css';
import { useRevealLocked } from './use-reveal-locked';
import { Window } from './window';

export function ShopListPage() {
  const { pages, shopTexts } = useMessages();
  return (
    <main class={pageStyles.page} data-details="long">
      <Window title={pages.shopList} class={pageStyles.list}>
        <FilterTabs
          filters={SHOP_FILTERS}
          selected={shopFilter}
          names={shopTexts.filters}
          countOf={(filter) => filterShops(filter, storyPoint.value).length}
        />
        <ShopTable />
      </Window>
      <Window title={shopTexts.shop} class={pageStyles.panel}>
        <ShopPanel />
      </Window>
    </main>
  );
}

const COLUMN_COUNT = 4;

function ShopTable() {
  const { shopTexts } = useMessages();
  const ref = useRevealLocked<number, HTMLTableElement>(shopDetail);
  const filter = shopFilter.value;
  const shops = filterShops(filter, storyPoint.value);
  return (
    <div key={filter} class={tableStyles.scroller} data-scroll="y">
      <table ref={ref} class={`${tableStyles.table} ${styles.table}`}>
        <thead>
          <tr>
            <th scope="col">{shopTexts.shop}</th>
            <th scope="col">{shopTexts.columns.place}</th>
            <th scope="col">{shopTexts.columns.sells}</th>
            <th scope="col">{shopTexts.columns.available}</th>
          </tr>
        </thead>
        {byArea(shops, ({ zone }) => zoneOf(zone).area).map(
          ({ area, entries }) => (
            <tbody key={area}>
              <tr class={tableStyles.area}>
                <th scope="rowgroup" colSpan={COLUMN_COUNT}>
                  <AreaLabel area={area} /> <small>{entries.length}</small>
                </th>
              </tr>
              {entries.map((shop) => (
                <ShopRow key={shop.id} shop={shop} />
              ))}
            </tbody>
          ),
        )}
      </table>
      {!shops.length && (
        <p role="status" class="empty">
          {shopTexts.noEntries}
        </p>
      )}
    </div>
  );
}

function ShopRow({ shop }: { shop: Shop }) {
  const { itemTexts, zoneTexts } = useMessages();
  const textsOf = useShopTexts();
  const stockText = useStockText();
  const { number, zone } = shop;
  const isSelected = useComputed(() => shopDetail.shown.value === number).value;
  const isLocked = useComputed(() => shopDetail.locked.value === number).value;
  const isHidden = isShopHidden(shop);
  const state = stateOfShop(shop, storyPoint.value);
  return (
    <tr
      data-name={number}
      data-dim={state !== 'now' || undefined}
      data-selected={isSelected || undefined}
      onClick={() => {
        linkedWeapon.value = null;
        shopDetail.toggleLock(number);
      }}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') shopDetail.preview(number);
      }}
    >
      <th scope="row">
        <button
          type="button"
          aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        >
          {isHidden ? (
            <HiddenName label={itemTexts.hidden.shop} />
          ) : (
            textsOf(shop).name
          )}
        </button>
      </th>
      <td data-column="place">
        <span>
          <ZoneThumbnail zone={zone} isHidden={isHidden} />
          <span>
            {isHidden ? (
              <HiddenName label={zoneTexts.states[state]} />
            ) : (
              <PlaceLabel zone={zone} isShort />
            )}
          </span>
        </span>
      </td>
      <td data-column="sells">{stockText(shop)}</td>
      <td data-column="state">{zoneTexts.states[state]}</td>
    </tr>
  );
}
