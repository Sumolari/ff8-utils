import type { ComponentChildren } from 'preact';
import { fill, rangeText } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { FAMILIAR, gfsWithItem, taughtBy } from '@/logic/guardian-forces';
import {
  type EnemySource,
  enemiesWith,
  type Gift,
  type GiftSource,
  giftsOf,
  itemOf,
  percentOf,
  placesOfUse,
  type Refinement,
  refinedFrom,
  refinedInto,
  sourcesOf,
  type Weapon,
  weaponsWith,
} from '@/logic/items';
import { type Shop, shopsOfItem, stateOfShop, stockEntry } from '@/logic/shops';
import { type DiscNumber, discsOf } from '@/logic/story';
import { CHOCOBO_FOREST } from '@/logic/zones';
import {
  isAbilityAvailable,
  isCardHidden,
  isCharacterHidden,
  isEnemyHidden,
  isGiftHidden,
  isItemHidden,
  isShopHidden,
  itemDetail,
  layout,
  openSource,
  revealSecret,
  revealShop,
  storyPoint,
} from '@/state/store';
import { AbilityLink, GfLink, useChangeText } from './ability-name';
import detailStyles from './detail-panel.module.css';
import { EnemyLinks } from './enemy-link';
import { StoryPeriods } from './enemy-story';
import { GiverPicture } from './giver-picture';
import { type IconName, ItemIcon } from './item-icon';
import { Thing, useItemName } from './item-name';
import styles from './item-panel.module.css';
import { useFormats, useMessages, usePage } from './messages-context';
import { PlaceLabel, PlaceLink, ZoneThumbnail } from './place-name';
import placeStyles from './place-panel.module.css';
import { Portrait } from './portrait';
import { RichText } from './rich-text';
import { Secret } from './secret';
import { SourceTimeline } from './source-timeline';
import { SourceTitle } from './source-title';
import { WeaponPicture } from './weapon-picture';

/** The details of the item that the user points at or touches. */
export function ItemPanel() {
  const { itemTexts } = useMessages();
  const item = itemDetail.shown.value;
  if (layout.value === 'phone') return null;
  if (item) return <ItemDetails key={item} id={item} />;
  return (
    <div role="status" class="empty">
      <p class="empty-title">{itemTexts.noItem}</p>
      <p class="for-mouse">{itemTexts.noItemMouse}</p>
      <p class="for-touch">{itemTexts.noItemTouch}</p>
    </div>
  );
}

export function ItemDetails({ id }: { id: number }) {
  const { itemDescriptions, itemTexts, zoneTexts } = useMessages();
  const nameOf = useItemName();
  const { kind } = itemOf(id);
  const isHidden = isItemHidden(id);
  return (
    <div
      class={detailStyles.details}
      data-long
      data-single
      data-locked={itemDetail.locked.value === id || undefined}
    >
      <div class={detailStyles.heading}>
        <h3 tabIndex={-1}>
          <Secret
            isHidden={isHidden}
            label={itemTexts.hidden.item}
            onReveal={() => revealSecret('item', id)}
          >
            {nameOf(id)}
          </Secret>
        </h3>
        <span class={styles.kind}>
          <ItemIcon name={kind} />
          {itemTexts.kinds[kind]}
        </span>
      </div>
      <section
        class={detailStyles.scroller}
        data-scroll="y"
        aria-label={itemTexts.data}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls this area.
        tabIndex={0}
      >
        {isHidden ? (
          <p class={styles.later}>{zoneTexts.longStates.later}</p>
        ) : (
          <div class={placeStyles.content}>
            <p>{(itemDescriptions as Record<string, string>)[id]}</p>
            <Facts id={id} />
            <SourceTimeline item={id} />
            <Shops id={id} />
            <Gifts id={id} />
            <Enemies id={id} kind="mug" title={itemTexts.mugFrom} />
            <Enemies id={id} kind="drop" title={itemTexts.dropFrom} />
            <Refinements title={itemTexts.refineFrom} list={refinedFrom(id)} />
            {!sourcesOf(id).length && <p>{itemTexts.noSource}</p>}
            <Refinements title={itemTexts.refineInto} list={refinedInto(id)} />
            <Weapons id={id} />
          </div>
        )}
      </section>
    </div>
  );
}

function Facts({ id }: { id: number }) {
  const { gfTexts, itemTexts } = useMessages();
  const changeText = useChangeText();
  const { formatList, formatNumber } = useFormats();
  const item = itemOf(id);
  const gil = (value: number) =>
    fill(itemTexts.gil, { amount: formatNumber(value) });
  const places = placesOfUse(item).map((place) => itemTexts.places[place]);
  const ability = taughtBy(id);
  const gfs = gfsWithItem(id);
  const facts: [string, ComponentChildren][] = [
    [
      itemTexts.price,
      shopsOfItem(id).length ? gil(item.price) : itemTexts.notSold,
    ],
    [itemTexts.sellPrice, gil(item.sellPrice)],
    [itemTexts.user, itemTexts.users[item.kind]],
    ...(places.length
      ? [[itemTexts.usedIn, formatList(places)] as [string, string]]
      : []),
  ];
  return (
    <>
      <dl class={`${placeStyles.facts} ${styles.facts}`}>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {ability !== undefined && (
        <p>
          <RichText
            text={gfTexts.teaches}
            values={{ ability: <AbilityLink id={ability} /> }}
          />
        </p>
      )}
      {gfs.length > 0 && (
        <p>
          <RichText
            text={gfs.length > 1 ? gfTexts.givesAll : gfTexts.gives}
            values={{
              gf: <GfLink name={gfs[0].gf.id} />,
              change: changeText(gfs[0].change),
            }}
          />
        </p>
      )}
    </>
  );
}

interface GroupProps {
  icon: IconName;
  title: string;
  count: number;
  children: ComponentChildren;
}

/** A group with the icon of the list. */
export function SourceGroup({ icon, title, count, children }: GroupProps) {
  return (
    <div class={detailStyles.group}>
      <SourceTitle icon={icon} title={title} count={count} />
      {children}
    </div>
  );
}

/** The entries that are spoilers go to the end. */
export const hiddenLast = <T,>(
  entries: T[],
  isHidden: (entry: T) => boolean,
) => [
  ...entries.filter((entry) => !isHidden(entry)),
  ...entries.filter(isHidden),
];

/** Returns a function that writes the first and the last disc. */
export const useDiscs = () => {
  const { itemTexts } = useMessages();
  return ([first, last]: [string, string] | [DiscNumber, DiscNumber]) =>
    first === last
      ? fill(itemTexts.disc, { disc: first })
      : fill(itemTexts.discs, { first, last });
};

function Shops({ id }: { id: number }) {
  const { itemTexts } = useMessages();
  const shops = shopsOfItem(id);
  if (!shops.length) return null;
  return (
    <SourceGroup icon="shop" title={itemTexts.buyAt} count={shops.length}>
      <ul class={placeStyles.entries}>
        {hiddenLast(shops, isShopHidden).map((shop) => (
          <ShopEntry
            key={shop.id}
            shop={shop}
            isRare={stockEntry(shop, id)?.isRare}
          />
        ))}
      </ul>
    </SourceGroup>
  );
}

/** Returns a function that gives the name of a shop. */
export const useShopTexts = () => {
  const { shops } = useMessages();
  return (shop: Shop) =>
    (shops as Record<string, { name: string; column?: string; note?: string }>)[
      shop.id
    ];
};

interface ShopProps {
  shop: Shop;
  isRare?: boolean;
  /** The place is already known, so the link has the name of the shop. */
  isInZone?: boolean;
}

export function ShopEntry({ shop, isRare, isInZone }: ShopProps) {
  const { language, messages } = usePage();
  const { itemTexts, shopTexts, zoneTexts } = messages;
  const discsText = useDiscs();
  const textsOf = useShopTexts();
  const isHidden = isShopHidden(shop);
  return (
    <li>
      <ZoneThumbnail zone={shop.zone} isHidden={isHidden} />
      <div>
        <Secret
          isHidden={isHidden}
          label={itemTexts.hidden.shop}
          onReveal={() => revealShop(shop.number)}
        >
          <a
            class={detailStyles.link}
            href={`${PATHS[language].shopList}#shop-${shop.number}`}
          >
            {isInZone ? textsOf(shop).name : <PlaceLabel zone={shop.zone} />}
          </a>
        </Secret>
        <small>
          {isHidden
            ? zoneTexts.states[stateOfShop(shop, storyPoint.value)]
            : [
                ...(isInZone ? [] : [textsOf(shop).name]),
                discsText(discsOf(shop.periods)),
              ].join(' · ')}
        </small>
        {isRare && (
          <small>
            <RichText
              text={shopTexts.onlyWith}
              values={{ ability: <AbilityLink id={FAMILIAR} /> }}
            />
          </small>
        )}
      </div>
    </li>
  );
}

/** Returns a function that gives the texts of a gift. */
export const useGiftTexts = () => {
  const { gifts } = useMessages();
  return ({ id }: Gift) =>
    (gifts as Record<string, { who: string; how: string }>)[id];
};

function Gifts({ id }: { id: number }) {
  const { itemTexts } = useMessages();
  const gifts = giftsOf(id);
  if (!gifts.length) return null;
  const inOrder = hiddenLast(gifts, ({ gift, periods }) =>
    isGiftHidden(gift, periods),
  );
  return (
    <SourceGroup icon="gift" title={itemTexts.giftOrFind} count={gifts.length}>
      <ul class={styles.gifts}>
        {inOrder.map((source) => (
          <GiftEntry key={source.gift.id} item={id} {...source} />
        ))}
      </ul>
    </SourceGroup>
  );
}

interface GiftProps extends GiftSource {
  item?: number;
  card?: number;
}

export function GiftEntry({ item, card, gift, entry, periods }: GiftProps) {
  const { language, messages } = usePage();
  const { chocoboTexts, itemTexts, zoneTexts } = messages;
  const { formatSentences } = useFormats();
  const textsOf = useGiftTexts();
  if (isGiftHidden(gift, periods))
    return (
      <li>
        <ZoneThumbnail zone={gift.zone} isHidden />
        <div>
          <Secret
            isHidden
            label={itemTexts.hidden.gift}
            onReveal={() => revealSecret('gift', gift.id, gift.zone)}
          >
            {null}
          </Secret>
          <small>{zoneTexts.states.later}</small>
        </div>
      </li>
    );
  const { who, how } = textsOf(gift);
  const { amount, chance, isOnce } = entry;
  const isGiven = gift.model || gift.character;
  return (
    <li>
      <ZoneThumbnail zone={gift.zone} />
      <div>
        <PlaceLink zone={gift.zone} />
        <dl>
          <dt>{isGiven ? itemTexts.who : itemTexts.where}</dt>
          <dd>
            <button
              type="button"
              class={styles.who}
              aria-haspopup="dialog"
              onClick={() => openSource({ type: 'giver', item, card, gift })}
            >
              <GiverPicture gift={gift} />
              <span class={detailStyles.link}>{who}</span>
            </button>
          </dd>
          <dt>{itemTexts.whenShort}</dt>
          <dd class={styles.when}>
            <StoryPeriods periods={periods} />
          </dd>
          <dt>{itemTexts.how}</dt>
          <dd>
            {how}{' '}
            {gift.zone === CHOCOBO_FOREST && (
              <a class={detailStyles.link} href={PATHS[language].chocobo}>
                {chocoboTexts.show}
              </a>
            )}{' '}
            {gift.relation && (
              <button
                type="button"
                class={`${detailStyles.link} ${styles.others}`}
                aria-haspopup="dialog"
                onClick={() => openSource({ type: 'others', item, card, gift })}
              >
                {itemTexts.others[gift.relation]}
              </button>
            )}
          </dd>
          <dt>{itemTexts.amount}</dt>
          <dd>
            {formatSentences([
              fill(isOnce ? itemTexts.once : itemTexts.always, {
                amount: amount ?? 1,
              }),
              ...(chance === undefined
                ? []
                : [fill(itemTexts.chance, { percent: percentOf(chance) })]),
            ])}
          </dd>
        </dl>
      </div>
    </li>
  );
}

interface EnemiesProps {
  id: number;
  kind: 'mug' | 'drop';
  title: string;
}

function Enemies({ id, kind, title }: EnemiesProps) {
  const messages = useMessages();
  const discsText = useDiscs();
  const sources = enemiesWith(id, kind);
  if (!sources.length) return null;
  const textOf = ({ smallest, largest, levels, discs }: EnemySource) =>
    [
      smallest === largest ? String(smallest) : `${smallest}–${largest}`,
      ...(levels ? [rangeText(messages, levels.from, levels.to)] : []),
      discsText(discs),
    ].join(' · ');
  const texts = new Map(
    sources.map((source) => [source.enemy, textOf(source)]),
  );
  return (
    <SourceGroup icon={kind} title={title} count={sources.length}>
      <EnemyLinks
        enemies={hiddenLast(
          sources.map(({ enemy }) => enemy),
          isEnemyHidden,
        )}
        noteOf={(enemy) =>
          isEnemyHidden(enemy)
            ? messages.zoneTexts.states.later
            : (texts.get(enemy) ?? '')
        }
      />
    </SourceGroup>
  );
}

const isThingHidden = ({ type, id }: Refinement['from']) =>
  (type === 'item' && isItemHidden(id)) ||
  (type === 'card' && isCardHidden(id));

export function Refinements({
  title,
  list,
}: {
  title: string;
  list: Refinement[];
}) {
  if (!list.length) return null;
  return (
    <SourceGroup icon="refine" title={title} count={list.length}>
      <RefinementList list={list} />
    </SourceGroup>
  );
}

export function RefinementList({
  list,
  hasAbility = true,
}: {
  list: Refinement[];
  /** Without it, the ability of all the entries is already known. */
  hasAbility?: boolean;
}) {
  const { itemTexts, zoneTexts } = useMessages();
  const inOrder = hiddenLast(
    list,
    ({ from, to }) => isThingHidden(from) || isThingHidden(to),
  );
  return (
    <ul class={styles.refinements}>
      {inOrder.map(({ ability, from, to }) => (
        <li key={`${from.type} ${from.id} ${to.type} ${to.id}`}>
          <Thing thing={from} />
          <span class={styles.arrow}>
            <span class="visually-hidden">{itemTexts.into}</span>
          </span>
          <Thing thing={to} />
          {hasAbility && (
            <small>
              <RichText
                text={itemTexts.ability}
                values={{ ability: <AbilityLink id={ability} /> }}
              />
              {!isAbilityAvailable(ability) && ` · ${zoneTexts.states.later}`}
            </small>
          )}
        </li>
      ))}
    </ul>
  );
}

function Weapons({ id }: { id: number }) {
  const { itemTexts } = useMessages();
  const weapons = weaponsWith(id);
  if (!weapons.length) return null;
  return (
    <SourceGroup
      icon="weapons"
      title={itemTexts.weapons}
      count={weapons.length}
    >
      <ul class={placeStyles.entries}>
        {hiddenLast(weapons, ({ character }) =>
          isCharacterHidden(character),
        ).map((weapon) => (
          <WeaponEntry key={weapon.index} id={id} weapon={weapon} />
        ))}
      </ul>
    </SourceGroup>
  );
}

function WeaponEntry({ id, weapon }: { id: number; weapon: Weapon }) {
  const { language, messages } = usePage();
  const { characters, itemTexts, weapons, zoneTexts } = messages;
  const { character, index, items } = weapon;
  const isHidden = isCharacterHidden(character);
  const amount = items.find(({ item }) => item === id)?.amount ?? 1;
  return (
    <li>
      {isHidden ? (
        <span class={styles.noWeapon} />
      ) : (
        <WeaponPicture index={index} />
      )}
      <div>
        <Secret
          isHidden={isHidden}
          label={itemTexts.hidden.character}
          onReveal={() => revealSecret('character', character)}
        >
          <a
            class={detailStyles.link}
            href={`${PATHS[language].shopList}#weapon-${index}`}
          >
            {weapons[index]}
          </a>
        </Secret>
        <small>
          {isHidden ? (
            zoneTexts.states.later
          ) : (
            <>
              <Portrait name={character} class={styles.portrait} />
              {characters[character]}, {amount} ×
            </>
          )}
        </small>
      </div>
    </li>
  );
}
