import { useEffect, useRef } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { FAMILIAR } from '@/logic/guardian-forces';
import { itemOf, WEAPONS } from '@/logic/items';
import { type Shop, shopOf, stateOfShop, stockOf } from '@/logic/shops';
import type { Character } from '@/logic/story';
import { zoneOf } from '@/logic/zones';
import {
  isCharacterHidden,
  isShopHidden,
  layout,
  linkedWeapon,
  revealSecret,
  revealShop,
  shopDetail,
  storyPoint,
} from '@/state/store';
import { AbilityLink } from './ability-name';
import { DetailActions } from './detail-actions';
import detailStyles from './detail-panel.module.css';
import { StoryPeriods } from './enemy-story';
import { ItemIcon } from './item-icon';
import { ItemLink, Thing } from './item-name';
import { useShopTexts } from './item-panel';
import { MarkedPicture } from './marked-picture';
import { useFormats, useMessages, usePage } from './messages-context';
import { PanelGroup } from './panel-group';
import { AreaLabel, PlaceLink, ZoneThumbnail } from './place-name';
import placeStyles from './place-panel.module.css';
import { Portrait } from './portrait';
import { HiddenName, Secret } from './secret';
import styles from './shop-panel.module.css';
import { WeaponPicture } from './weapon-picture';

/** Returns a function that tells how many things a shop has. */
export const useStockText = () => {
  const { shopTexts } = useMessages();
  return (shop: Shop) =>
    shop.stock === undefined
      ? fill(shopTexts.weaponCount, { count: WEAPONS.length })
      : fill(shopTexts.itemCount, { count: stockOf(shop).length });
};

/** The details of the shop that the user points at or touches. */
export function ShopPanel() {
  const { shopTexts } = useMessages();
  const number = shopDetail.shown.value;
  if (layout.value === 'phone') return null;
  if (number) return <ShopDetails key={number} number={number} />;
  return (
    <div role="status" class="empty">
      <p class="empty-title">{shopTexts.noShop}</p>
      <p class="for-mouse">{shopTexts.noShopMouse}</p>
      <p class="for-touch">{shopTexts.noShopTouch}</p>
    </div>
  );
}

interface DetailsProps {
  number: number;
  /** The weapon that a link names. */
  weapon?: number | null;
}

export function ShopDetails({
  number,
  weapon = linkedWeapon.value,
}: DetailsProps) {
  const { language, messages } = usePage();
  const { areas, itemTexts, shopTexts, zoneTexts } = messages;
  const shop = shopOf(number);
  const { mark, periods, scene, stock, zone } = shop;
  const { name, note } = useShopTexts()(shop);
  const { area } = zoneOf(zone);
  const state = stateOfShop(shop, storyPoint.value);
  const isHidden = isShopHidden(shop);
  return (
    <div
      class={detailStyles.details}
      data-long
      data-single
      data-locked={shopDetail.locked.value === number || undefined}
    >
      <div class={detailStyles.heading}>
        <h3 tabIndex={-1}>
          <Secret
            isHidden={isHidden}
            label={itemTexts.hidden.shop}
            onReveal={() => revealShop(number)}
          >
            {fill(shopTexts.title, { name, area: areas[area] })}
          </Secret>
        </h3>
        <span class={placeStyles.state} data-state={state}>
          {zoneTexts.longStates[state]}
        </span>
      </div>
      <section
        class={detailStyles.scroller}
        data-scroll="y"
        aria-label={shopTexts.data}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls this area.
        tabIndex={0}
      >
        <div class={placeStyles.content}>
          {!isHidden && (
            <>
              <MarkedPicture
                scene={scene}
                zone={zone}
                mark={mark}
                name={name}
              />
              <dl class={placeStyles.where}>
                <dt>{zoneTexts.place}</dt>
                <dd class={placeStyles.place}>
                  <ZoneThumbnail zone={zone} />
                  <PlaceLink zone={zone} />
                </dd>
                <dt>{zoneTexts.zone}</dt>
                <dd>
                  <AreaLabel area={area} />
                </dd>
              </dl>
              {note && <p>{note}</p>}
            </>
          )}
          <PanelGroup title={zoneTexts.story}>
            <StoryPeriods periods={periods} />
          </PanelGroup>
          {stock === undefined ? (
            <WeaponList linked={weapon} />
          ) : (
            <Stock shop={shop} />
          )}
        </div>
      </section>
      {!isHidden && (
        <DetailActions>
          <a
            class="button button-main"
            href={`${PATHS[language].zoneList}#zone-${zone}`}
          >
            {zoneTexts.showZone}
          </a>
        </DetailActions>
      )}
    </div>
  );
}

const usePrice = () => {
  const { itemTexts } = useMessages();
  const { formatNumber } = useFormats();
  return (price: number) =>
    fill(itemTexts.gil, { amount: formatNumber(price) });
};

function Stock({ shop }: { shop: Shop }) {
  const { itemTexts, shopTexts } = useMessages();
  const priceText = usePrice();
  const stock = stockOf(shop);
  const inOrder = [
    ...stock.filter(({ isRare }) => !isRare),
    ...stock.filter(({ isRare }) => isRare),
  ];
  return (
    <PanelGroup title={shopTexts.forSale} count={stock.length}>
      <table class={styles.table}>
        <thead>
          <tr>
            <th scope="col">{itemTexts.item}</th>
            <th scope="col">{shopTexts.kind}</th>
            <th scope="col">{shopTexts.price}</th>
          </tr>
        </thead>
        <tbody>
          {inOrder.map(({ item, isRare }) => {
            const { kind, price } = itemOf(item);
            return (
              <tr key={item}>
                <td>
                  <span class={styles.item}>
                    <ItemIcon name={kind} />
                    <span>
                      <ItemLink id={item} />
                      {isRare && (
                        <span class={styles.tag}>
                          <AbilityLink id={FAMILIAR} />
                        </span>
                      )}
                    </span>
                  </span>
                </td>
                <td>{itemTexts.kinds[kind]}</td>
                <td>{priceText(price)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </PanelGroup>
  );
}

const WEAPONS_OF = [...Map.groupBy(WEAPONS, ({ character }) => character)];

/** All the shops of this type improve the same weapons. */
function WeaponList({ linked }: { linked: number | null }) {
  const { shopTexts } = useMessages();
  const table = useRef<HTMLTableElement>(null);
  useEffect(() => {
    if (linked === null) return;
    // On the phone, the dialog opens after this component is ready.
    const frame = requestAnimationFrame(() =>
      table.current
        ?.querySelector(`[data-weapon="${linked}"]`)
        ?.scrollIntoView({ block: 'center' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [linked]);
  const isHidden = ([character]: [Character, unknown]) =>
    isCharacterHidden(character);
  return (
    <PanelGroup title={shopTexts.improvements} count={WEAPONS.length}>
      <table ref={table} class={`${styles.table} ${styles.weapons}`}>
        <thead>
          <tr>
            <th scope="col">{shopTexts.weapon}</th>
            <th scope="col">{shopTexts.items}</th>
            <th scope="col">{shopTexts.price}</th>
          </tr>
        </thead>
        {[
          ...WEAPONS_OF.filter((entry) => !isHidden(entry)),
          ...WEAPONS_OF.filter(isHidden),
        ].map(([character, weapons]) => (
          <CharacterWeapons
            key={character}
            character={character}
            weapons={weapons}
            linked={linked}
          />
        ))}
      </table>
    </PanelGroup>
  );
}

interface CharacterProps {
  character: Character;
  weapons: typeof WEAPONS;
  linked: number | null;
}

function CharacterWeapons({ character, weapons, linked }: CharacterProps) {
  const messages = useMessages();
  const { characters, itemTexts, zoneTexts } = messages;
  const priceText = usePrice();
  if (isCharacterHidden(character))
    return (
      <tbody>
        <tr class={styles.character}>
          <th scope="rowgroup" colSpan={3}>
            <span>
              <i class={styles.noPortrait} />
              <HiddenName label={itemTexts.hidden.character} />
              <small>
                {weapons.length} · {zoneTexts.states.later}
              </small>
              <button
                type="button"
                class={styles.show}
                title={itemTexts.showCharacter}
                onClick={({ currentTarget }) => {
                  // The names replace the button that has the focus.
                  currentTarget.closest('section')?.focus();
                  revealSecret('character', character);
                }}
              >
                {itemTexts.show}
              </button>
            </span>
          </th>
        </tr>
      </tbody>
    );
  return (
    <tbody>
      <tr class={styles.character}>
        <th scope="rowgroup" colSpan={3}>
          <span>
            <Portrait name={character} class={styles.portrait} />
            {characters[character]} <small>{weapons.length}</small>
          </span>
        </th>
      </tr>
      {weapons.map(({ index, items, price }) => (
        <tr
          key={index}
          data-weapon={index}
          data-current={linked === index || undefined}
        >
          <td>
            <span class={styles.item}>
              <WeaponPicture index={index} />
              <span>{messages.weapons[index]}</span>
            </span>
          </td>
          <td>
            {items.map(({ item, amount }) => (
              <Thing key={item} thing={{ type: 'item', id: item, amount }} />
            ))}
          </td>
          <td>{priceText(price)}</td>
        </tr>
      ))}
    </tbody>
  );
}
