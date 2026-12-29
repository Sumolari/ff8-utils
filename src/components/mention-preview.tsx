import type { ComponentChildren } from 'preact';
import { effectText, fill, slotShortName } from '@/i18n/format';
import { periodsOfGf } from '@/logic/availability';
import { playerOf, playersOfZone, uniqueCardOf } from '@/logic/card-players';
import { cardOf, kindOfLevel, levelOfCard, ownersOf } from '@/logic/cards';
import {
  amountOf,
  drawPoint,
  pointsOfSpell,
  visibilityOf,
} from '@/logic/draw-points';
import {
  columnValue,
  drawSources,
  ENEMIES,
  type EnemyName,
  levelGroupOf,
  WHOLE_GAME,
} from '@/logic/enemies';
import {
  abilityOf,
  type GfName,
  gfOf,
  isGf,
  learnersOf,
  teachersOf,
} from '@/logic/guardian-forces';
import { itemOf, refinedFromCard, sourcesOf } from '@/logic/items';
import { slotOfSpell } from '@/logic/junctions';
import type { Mention } from '@/logic/mentions';
import { shopOf, shopsOfItem, shopsOfZone, stockOf } from '@/logic/shops';
import { relativePower } from '@/logic/spell-bars';
import { cardsForSpell, refinedIntoSpell } from '@/logic/spell-sources';
import { effectNames, hasEffect, isPercentage, powerOf } from '@/logic/spells';
import { discsOf, type Period } from '@/logic/story';
import { pointsOfZone, zoneOf } from '@/logic/zones';
import type { Element } from '@/models/element';
import type { SpellName } from '@/models/spell';
import {
  ALL_BASE_STATS,
  ALL_STATS,
  BaseStat,
  ElementalStat,
} from '@/models/stat';
import {
  enemyLevels,
  isCardHidden,
  isEnemyHidden,
  isGfHidden,
  isItemHidden,
  isPlayerHidden,
  isShopHidden,
  isZoneHidden,
  junctions,
} from '@/state/store';
import { ABILITY_ICONS, GfThumbnail } from './ability-name';
import { CardFace } from './card-face';
import { CardPicture } from './card-picture';
import { EffectIcon } from './effect-icons';
import { EncounterMark } from './encounter-icon';
import { EnemyThumbnail } from './enemy-thumbnail';
import { PlayerPicture } from './giver-picture';
import { ItemIcon } from './item-icon';
import { useCardName, useItemName } from './item-name';
import { useDiscs } from './item-panel';
import { useKindName, useMentionName } from './mention-name';
import styles from './mention-preview.module.css';
import { useFormats, useMessages } from './messages-context';
import { AreaLabel, PlaceLabel, ZoneThumbnail } from './place-name';
import { LevelBoxes, usePlayerTexts } from './player-name';
import { RichText } from './rich-text';
import { HiddenName } from './secret';

/** The most important facts of an entry. Nothing inside it is a button or a link. */
export function MentionPreview({ mention }: { mention: Mention }) {
  switch (mention.kind) {
    case 'spell':
      return <SpellPreview id={mention.id} />;
    case 'enemy':
      return <EnemyPreview id={mention.id} />;
    case 'gf':
      return <GfPreview id={mention.id} />;
    case 'ability':
      return <AbilityPreview id={mention.id} />;
    case 'item':
      return <ItemPreview id={mention.id} />;
    case 'shop':
      return <ShopPreview id={mention.id} />;
    case 'card':
      return <CardPreview id={mention.id} />;
    case 'player':
      return <PlayerPreview id={mention.id} />;
    case 'zone':
      return <ZonePreview id={mention.id} />;
    case 'point':
      return <PointPreview id={mention.id} />;
  }
}

interface FrameProps {
  mention: Mention;
  picture?: ComponentChildren;
  isHidden?: boolean;
  /** Replaces the name of the type of entry. */
  kind?: ComponentChildren;
  subtitle?: ComponentChildren;
  /** The facts. A spoiler has none. */
  children?: ComponentChildren;
}

function Frame({
  mention,
  picture,
  isHidden,
  kind,
  subtitle,
  children,
}: FrameProps) {
  const kindName = useKindName()(mention.kind);
  const nameOf = useMentionName();
  return (
    <div class={styles.preview}>
      <header>
        {picture && (
          <span class={styles.picture}>
            {isHidden ? <span class={styles.noPicture} /> : picture}
          </span>
        )}
        <div>
          <small>{kind ?? kindName}</small>
          <strong>
            {isHidden ? <HiddenName label={kindName} /> : nameOf(mention)}
          </strong>
          {subtitle && !isHidden && (
            <span class={styles.subtitle}>{subtitle}</span>
          )}
        </div>
      </header>
      {children && !isHidden && <dl>{children}</dl>}
    </div>
  );
}

function Fact({
  name,
  children,
}: {
  name: string;
  children: ComponentChildren;
}) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const MOST_ENTRIES = 4;

interface EntriesProps<T> {
  entries: readonly T[];
  most?: number;
  /** Puts the names in line. */
  hasColumns?: boolean;
  children: (entry: T) => ComponentChildren;
}

/** The first entries of a list, and the number of the other ones. */
function Entries<T extends string | number | object>({
  entries,
  most = MOST_ENTRIES,
  hasColumns,
  children,
}: EntriesProps<T>) {
  const { mentionTexts } = useMessages();
  // The text about one more entry takes as much space as the entry.
  const shown = entries.length > most + 1 ? entries.slice(0, most) : entries;
  const others = entries.length - shown.length;
  return (
    <span class={styles.entries} data-columns={hasColumns || undefined}>
      {shown.map((entry, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the entries do not move.
        <span key={index}>{children(entry)}</span>
      ))}
      {others > 0 && (
        <span class={styles.others}>
          {fill(mentionTexts.more, { count: others })}
        </span>
      )}
    </span>
  );
}

function ItemEntry({ id, amount }: { id: number; amount?: string }) {
  const { itemTexts } = useMessages();
  const nameOf = useItemName();
  return (
    <>
      <ItemIcon name={itemOf(id).kind} />
      <span>
        {isItemHidden(id) ? (
          <HiddenName label={itemTexts.hidden.item} />
        ) : (
          nameOf(id)
        )}
        {amount && ` ×${amount}`}
      </span>
    </>
  );
}

function CardEntry({ id }: { id: number }) {
  const { itemTexts } = useMessages();
  const nameOf = useCardName();
  const isHidden = isCardHidden(id);
  return (
    <>
      <CardPicture id={id} isHidden={isHidden} />
      {isHidden ? (
        <HiddenName label={itemTexts.hidden.card} />
      ) : (
        <span>{fill(itemTexts.card, { name: nameOf(id) })}</span>
      )}
    </>
  );
}

function EnemyEntry({ id }: { id: EnemyName }) {
  const { enemies, ui } = useMessages();
  return isEnemyHidden(id) ? (
    <>
      <span class={styles.noPicture} />
      <HiddenName label={ui.enemy} />
    </>
  ) : (
    <>
      <EnemyThumbnail enemy={id} />
      <span>{enemies[id]}</span>
    </>
  );
}

function GfEntry({ id }: { id: GfName }) {
  const { gfTexts, guardianForces } = useMessages();
  return (
    <>
      <GfThumbnail name={id} />
      {isGfHidden(id) ? (
        <HiddenName label={gfTexts.hidden} />
      ) : (
        <span>{guardianForces[id]}</span>
      )}
    </>
  );
}

function ZoneEntry({ id }: { id: number }) {
  return (
    <>
      <ZoneThumbnail zone={id} />
      <span>
        <PlaceLabel zone={id} />
      </span>
    </>
  );
}

const useDiscsOf = () => {
  const discsText = useDiscs();
  return (periods: Period[]) => discsText(discsOf(periods));
};

function SpellPreview({ id }: { id: SpellName }) {
  const messages = useMessages();
  const { effects, mentionTexts, stats, ui, zoneTexts } = messages;
  const { formatValue } = useFormats();
  const slot = slotOfSpell(junctions.value, id);
  const best = ALL_BASE_STATS.filter((stat) => hasEffect(id, stat))
    .toSorted((a, b) => relativePower(id, b) - relativePower(id, a))
    .slice(0, 3);
  const special = ALL_STATS.filter(
    (stat) => isPercentage(stat) && hasEffect(id, stat),
  );
  const sources: [string, number][] = [
    [zoneTexts.enemies, drawSources(id, WHOLE_GAME).length],
    [zoneTexts.points, pointsOfSpell(id).length],
    [zoneTexts.items, refinedIntoSpell(id).length],
    [zoneTexts.columns.cards, cardsForSpell(id).length],
  ];
  return (
    <Frame
      mention={{ kind: 'spell', id }}
      subtitle={
        slot
          ? fill(ui.junctionedTo, { slot: slotShortName(messages, slot) })
          : ui.notJunctioned
      }
    >
      {best.length > 0 && (
        <Fact name={mentionTexts.bestFor}>
          {best
            .map((stat) => `${stats[stat].short} ${formatValue(id, stat)}`)
            .join(' · ')}
        </Fact>
      )}
      {special.map((stat) => {
        const names = effectNames(id, stat);
        const hasNames = names.length <= 2;
        return (
          <Fact key={stat} name={stats[stat].short}>
            <span class={styles.effects}>
              {effectText(messages, stat, powerOf(id, stat))}
              {names.map((effect) => (
                <span key={effect}>
                  <EffectIcon effect={effect} stat={stat} />
                  {hasNames && effects[effect]}
                </span>
              ))}
            </span>
          </Fact>
        );
      })}
      <Fact name={mentionTexts.getFrom}>
        {sources
          .filter(([, count]) => count > 0)
          .map(([name, count]) => `${name}: ${count}`)
          .join(' · ') || ui.noElements}
      </Fact>
    </Frame>
  );
}

function EnemyPreview({ id }: { id: EnemyName }) {
  const {
    effects,
    encounters,
    guardianForces,
    mentionTexts,
    spells,
    stats,
    ui,
  } = useMessages();
  const { formatList, formatNumber } = useFormats();
  const { draw, drop, elements, encounter } = ENEMIES[id];
  const level = Math.max(...enemyLevels(id));
  const group = levelGroupOf(id, level);
  const entries = Object.entries(elements) as [Element, number][];
  const list = (chosen: [Element, number][], hasPercent = false) => (
    <Entries entries={chosen}>
      {([element, damage]) => (
        <>
          <EffectIcon effect={element} stat={ElementalStat.def} />
          {effects[element]}
          {hasPercent && ` ${damage}%`}
        </>
      )}
    </Entries>
  );
  const weak = entries.filter(([, damage]) => damage > 100);
  const absorbed = entries.filter(([, damage]) => damage < 0);
  const immune = entries.filter(([, damage]) => damage === 0);
  return (
    <Frame
      mention={{ kind: 'enemy', id }}
      isHidden={isEnemyHidden(id)}
      picture={<EnemyThumbnail enemy={id} />}
      kind={
        encounter && (
          <span class={styles.encounter}>
            <EncounterMark type={encounter} />
            {encounters[encounter].name}
          </span>
        )
      }
      subtitle={`${ui.levelShort} ${level} · ${stats[BaseStat.hp].short} ${formatNumber(columnValue(id, BaseStat.hp, level))}`}
    >
      <Fact name={mentionTexts.weakness}>
        {weak.length ? list(weak, true) : ui.noElements}
      </Fact>
      {absorbed.length > 0 && <Fact name={ui.absorb}>{list(absorbed)}</Fact>}
      {immune.length > 0 && (
        <Fact name={mentionTexts.immunity}>{list(immune)}</Fact>
      )}
      {draw[group].length > 0 && (
        <Fact name={ui.draw}>
          {formatList(
            draw[group].map((name) => {
              if (!isGf(name)) return spells[name as SpellName];
              return isGfHidden(name) ? '…' : guardianForces[name];
            }),
          )}
        </Fact>
      )}
      {drop[group].length > 0 && (
        <Fact name={ui.drop}>
          <Entries entries={drop[group]}>
            {([item, smallest, largest]) => (
              <ItemEntry
                id={item}
                amount={
                  smallest === largest
                    ? String(smallest)
                    : `${smallest}–${largest}`
                }
              />
            )}
          </Entries>
        </Fact>
      )}
    </Frame>
  );
}

function GfPreview({ id }: { id: GfName }) {
  const { effects, gfTexts, guardianForceAttacks, itemTexts, mentionTexts } =
    useMessages();
  const discsText = useDiscsOf();
  const { battle, draw, element, item, zones } = gfOf(id);
  return (
    <Frame
      mention={{ kind: 'gf', id }}
      isHidden={isGfHidden(id)}
      picture={<GfThumbnail name={id} />}
      subtitle={guardianForceAttacks[id]}
    >
      <Fact name={gfTexts.element}>
        {element ? (
          <span class={styles.effects}>
            <span>
              <EffectIcon effect={element} stat={ElementalStat.atk} />
              {effects[element]}
            </span>
          </span>
        ) : (
          gfTexts.noElement
        )}
      </Fact>
      <Fact name={gfTexts.howToGet}>
        {zones && (
          <Entries entries={zones}>{(zone) => <ZoneEntry id={zone} />}</Entries>
        )}
        {[
          { enemies: battle, text: mentionTexts.defeat },
          { enemies: draw, text: mentionTexts.draw },
        ].map(
          ({ enemies, text }) =>
            enemies && (
              <Entries key={text} entries={enemies}>
                {(enemy) => (
                  <RichText
                    text={text}
                    values={{ enemy: <EnemyEntry id={enemy} /> }}
                  />
                )}
              </Entries>
            ),
        )}
        {item !== undefined && (
          <span class={styles.entries}>
            <span>
              <RichText
                text={mentionTexts.useItem}
                values={{ item: <ItemEntry id={item} /> }}
              />
            </span>
          </span>
        )}
      </Fact>
      <Fact name={itemTexts.whenShort}>{discsText(periodsOfGf(id))}</Fact>
    </Frame>
  );
}

function AbilityPreview({ id }: { id: number }) {
  const { abilityDescriptions, gfTexts, itemTexts } = useMessages();
  const { kind, points } = abilityOf(id);
  const learners = learnersOf(id);
  const teachers = teachersOf(id);
  return (
    <Frame
      mention={{ kind: 'ability', id }}
      subtitle={
        <>
          <ItemIcon name={ABILITY_ICONS[kind]} />
          {fill(gfTexts.abilityCount, { points })}
        </>
      }
    >
      <Fact name={gfTexts.effect}>{abilityDescriptions[id]}</Fact>
      {learners.length > 0 && (
        <Fact name={itemTexts.users.gf}>
          <Entries entries={learners} most={6} hasColumns>
            {({ gf }) => <GfEntry id={gf.id} />}
          </Entries>
        </Fact>
      )}
      {teachers.length > 0 && (
        <Fact name={itemTexts.item}>
          <Entries entries={teachers}>
            {(item) => <ItemEntry id={item} />}
          </Entries>
        </Fact>
      )}
    </Frame>
  );
}

function ItemPreview({ id }: { id: number }) {
  const { gfTexts, itemDescriptions, itemTexts, mentionTexts, shopTexts } =
    useMessages();
  const { formatList, formatNumber } = useFormats();
  const { kind, price, sellPrice } = itemOf(id);
  const gil = (amount: number) =>
    fill(itemTexts.gil, { amount: formatNumber(amount) });
  const sources = sourcesOf(id);
  return (
    <Frame
      mention={{ kind: 'item', id }}
      isHidden={isItemHidden(id)}
      picture={
        <span class={styles.kindIcon}>
          <ItemIcon name={kind} />
        </span>
      }
      subtitle={itemTexts.kinds[kind]}
    >
      <Fact name={gfTexts.effect}>
        {(itemDescriptions as Record<string, string>)[id]}
      </Fact>
      <Fact name={shopTexts.price}>
        {shopsOfItem(id).length
          ? fill(mentionTexts.prices, {
              price: gil(price),
              sellPrice: gil(sellPrice),
            })
          : itemTexts.notSold}
      </Fact>
      {sources.length > 0 && (
        <Fact name={itemTexts.ways}>
          {formatList(sources.map((source) => itemTexts.sources[source]))}
        </Fact>
      )}
    </Frame>
  );
}

function ShopPreview({ id }: { id: number }) {
  const { shopTexts, zoneTexts } = useMessages();
  const discsText = useDiscsOf();
  const shop = shopOf(id);
  return (
    <Frame
      mention={{ kind: 'shop', id }}
      isHidden={isShopHidden(shop)}
      subtitle={discsText(shop.periods)}
    >
      <Fact name={zoneTexts.place}>
        <Entries entries={[shop.zone]}>
          {(zone) => <ZoneEntry id={zone} />}
        </Entries>
      </Fact>
      <Fact name={shopTexts.columns.sells}>
        {shop.stock === undefined ? (
          shopTexts.improvements
        ) : (
          <Entries entries={stockOf(shop)} most={3}>
            {({ item }) => <ItemEntry id={item} />}
          </Entries>
        )}
      </Fact>
    </Frame>
  );
}

function CardPreview({ id }: { id: number }) {
  const { cardTexts, effects, itemTexts, mentionTexts, playerTexts, spells } =
    useMessages();
  const { titleOf } = usePlayerTexts();
  const { element } = cardOf(id);
  const level = levelOfCard(id);
  const owners = ownersOf(id);
  return (
    <Frame
      mention={{ kind: 'card', id }}
      isHidden={isCardHidden(id)}
      picture={<CardFace id={id} isSmall />}
      subtitle={`${fill(cardTexts.level, { level })} · ${cardTexts.kinds[kindOfLevel(level)]}`}
    >
      <Fact name={cardTexts.element}>
        {element ? (
          <span class={styles.effects}>
            <span>
              <EffectIcon effect={element} stat={ElementalStat.atk} />
              {effects[element]}
            </span>
          </span>
        ) : (
          cardTexts.noElement
        )}
      </Fact>
      {owners.length > 0 && (
        <Fact name={mentionTexts.winAgainst}>
          <Entries entries={owners}>
            {(player) => {
              const isHidden = isPlayerHidden(player);
              return (
                <>
                  <PlayerPicture player={player} isHidden={isHidden} isPlain />
                  <span>
                    {isHidden ? (
                      <HiddenName label={playerTexts.hidden} />
                    ) : (
                      titleOf(player)
                    )}
                  </span>
                </>
              );
            }}
          </Entries>
        </Fact>
      )}
      <Fact name={itemTexts.refineInto}>
        <Entries entries={refinedFromCard(id)}>
          {({ to }) => {
            if (to.type === 'spell')
              return (
                <>
                  <ItemIcon name="spell" />
                  {spells[to.id]} ×{to.amount}
                </>
              );
            if (to.type === 'card') return <CardEntry id={to.id} />;
            return <ItemEntry id={to.id} amount={String(to.amount)} />;
          }}
        </Entries>
      </Fact>
    </Frame>
  );
}

function PlayerPreview({ id }: { id: number }) {
  const { itemTexts, playerTexts } = useMessages();
  const { formatList } = useFormats();
  const player = playerOf(id);
  const card = uniqueCardOf(player);
  const [smallest, largest] = player.chance;
  const percent = smallest === largest ? largest : `${smallest}–${largest}`;
  return (
    <Frame
      mention={{ kind: 'player', id }}
      isHidden={isPlayerHidden(player)}
      picture={<PlayerPicture player={player} isPlain />}
      subtitle={<ZoneEntry id={player.zone} />}
    >
      <Fact name={playerTexts.difficulty}>
        {formatList(
          player.difficulties.map(
            (difficulty) => playerTexts.difficulties[difficulty].name,
          ),
        )}
      </Fact>
      <Fact name={playerTexts.columns.levels}>
        <LevelBoxes levels={player.levels} />
      </Fact>
      {card !== undefined && (
        <Fact name={playerTexts.unique}>
          <Entries entries={[card]}>
            {(unique) => (
              <>
                <CardEntry id={unique} />
                {fill(itemTexts.percent, { percent })}
              </>
            )}
          </Entries>
        </Fact>
      )}
    </Frame>
  );
}

function ZonePreview({ id }: { id: number }) {
  const { mentionTexts, ui, zoneTexts } = useMessages();
  const { formatList } = useFormats();
  const discsText = useDiscsOf();
  const zone = zoneOf(id);
  const others = [
    pointsOfZone(zone).length > 0 && zoneTexts.points,
    shopsOfZone(id).length > 0 && zoneTexts.shops,
    playersOfZone(id).length > 0 && zoneTexts.cards,
  ].filter((text) => text !== false);
  return (
    <Frame
      mention={{ kind: 'zone', id }}
      isHidden={isZoneHidden(id)}
      picture={<ZoneThumbnail zone={id} />}
      subtitle={
        <>
          <AreaLabel area={zone.area} /> · {discsText(zone.periods)}
        </>
      }
    >
      <Fact name={zoneTexts.enemies}>
        {zone.enemies.length ? (
          <Entries entries={zone.enemies}>
            {(enemy) => <EnemyEntry id={enemy} />}
          </Entries>
        ) : (
          ui.noElements
        )}
      </Fact>
      {zone.items.length > 0 && (
        <Fact name={zoneTexts.items}>
          <Entries entries={zone.items}>
            {(item) => <ItemEntry id={item} />}
          </Entries>
        </Fact>
      )}
      {others.length > 0 && (
        <Fact name={mentionTexts.also}>{formatList(others)}</Fact>
      )}
    </Frame>
  );
}

function PointPreview({ id }: { id: number }) {
  const { zoneTexts } = useMessages();
  const point = drawPoint(id);
  return (
    <Frame
      mention={{ kind: 'point', id }}
      picture={<ZoneThumbnail zone={point.zone} />}
      subtitle={<PlaceLabel zone={point.zone} />}
    >
      <Fact name={zoneTexts.amount}>{amountOf(point)}</Fact>
      <Fact name={zoneTexts.refill}>
        {point.refills ? zoneTexts.yes : zoneTexts.once}
      </Fact>
      <Fact name={zoneTexts.visibility}>
        {zoneTexts.visibilities[visibilityOf(point)].name}
      </Fact>
    </Frame>
  );
}
