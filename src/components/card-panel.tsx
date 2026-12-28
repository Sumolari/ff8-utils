import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { type CardPlayer, stateOfPlayer } from '@/logic/card-players';
import {
  cardOf,
  giftsOfCard,
  isUnique,
  kindOfLevel,
  levelOfCard,
  ownersOf,
  queenCard,
  totalOf,
  usersOf,
} from '@/logic/cards';
import { SOURCES_OF_CARDS } from '@/logic/cards.build';
import type { EnemyName } from '@/logic/enemies';
import { refinedFromCard } from '@/logic/items';
import { ElementalStat } from '@/models/stat';
import {
  cardDetail,
  isCardHidden,
  isEnemyHidden,
  isGiftHidden,
  isPlayerHidden,
  layout,
  revealPlayer,
  revealSecret,
  storyPoint,
} from '@/state/store';
import { CardFace } from './card-face';
import styles from './card-panel.module.css';
import detailStyles from './detail-panel.module.css';
import { EffectIcon } from './effect-icons';
import { EnemyLinks } from './enemy-link';
import { PlayerPicture } from './giver-picture';
import type { IconName } from './item-icon';
import { useCardName } from './item-name';
import { GiftEntry, hiddenLast, Refinements, SourceGroup } from './item-panel';
import itemStyles from './item-panel.module.css';
import { useMessages, usePage } from './messages-context';
import placeStyles from './place-panel.module.css';
import { usePlayerTexts } from './player-name';
import { Secret } from './secret';

/** The details of the card that the user points at or touches. */
export function CardPanel() {
  const { cardTexts } = useMessages();
  const card = cardDetail.shown.value;
  if (layout.value === 'phone') return null;
  if (card !== null) return <CardDetails key={card} id={card} />;
  return (
    <div role="status" class="empty">
      <p class="empty-title">{cardTexts.noCard}</p>
      <p class="for-mouse">{cardTexts.noCardMouse}</p>
      <p class="for-touch">{cardTexts.noCardTouch}</p>
    </div>
  );
}

export function CardDetails({ id }: { id: number }) {
  const { cardTexts, itemTexts, zoneTexts } = useMessages();
  const nameOf = useCardName();
  const { change, drop, given = [] } = cardOf(id);
  const isHidden = isCardHidden(id);
  return (
    <div
      class={detailStyles.details}
      data-long
      data-single
      data-locked={cardDetail.locked.value === id || undefined}
    >
      <div class={detailStyles.heading}>
        <h3 tabIndex={-1}>
          <Secret
            isHidden={isHidden}
            label={itemTexts.hidden.card}
            onReveal={() => revealSecret('card', id)}
          >
            {nameOf(id)}
          </Secret>
        </h3>
        <span class={itemStyles.kind}>
          {fill(cardTexts.level, { level: levelOfCard(id) })}
        </span>
      </div>
      <section
        class={detailStyles.scroller}
        data-scroll="y"
        aria-label={cardTexts.data}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls this area.
        tabIndex={0}
      >
        {isHidden ? (
          <p class={itemStyles.later}>{zoneTexts.longStates.later}</p>
        ) : (
          <div class={placeStyles.content}>
            <Facts id={id} />
            <Players id={id} />
            <Enemies
              icon="change"
              title={cardTexts.changeFrom}
              enemies={change}
            />
            <Enemies icon="drop" title={cardTexts.dropFrom} enemies={drop} />
            <Enemies icon="gift" title={cardTexts.given} enemies={given} />
            <Gifts id={id} />
            {!SOURCES_OF_CARDS[id].length && <p>{cardTexts.noSource}</p>}
            <Refinements
              title={itemTexts.refineInto}
              list={refinedFromCard(id)}
            />
          </div>
        )}
      </section>
    </div>
  );
}

function Facts({ id }: { id: number }) {
  const { cardTexts, effects } = useMessages();
  const card = cardOf(id);
  const { element } = card;
  return (
    <div class={styles.card}>
      <div class={styles.face}>
        <CardFace id={id} />
      </div>
      <dl class={styles.facts}>
        <div>
          <dt>{cardTexts.kind}</dt>
          <dd>{cardTexts.kinds[kindOfLevel(levelOfCard(id))]}</dd>
        </div>
        <div>
          <dt>{cardTexts.element}</dt>
          <dd>
            {element && (
              <EffectIcon effect={element} stat={ElementalStat.atk} />
            )}
            {element ? effects[element] : cardTexts.noElement}
          </dd>
        </div>
        <div>
          <dt>{cardTexts.total}</dt>
          <dd>{totalOf(card)}</dd>
        </div>
        <div>
          <dt>{cardTexts.times}</dt>
          <dd>{isUnique(id) ? cardTexts.once : cardTexts.noLimit}</dd>
        </div>
      </dl>
    </div>
  );
}

const CHARACTER_RINOA = 106;

function Players({ id }: { id: number }) {
  const { language, messages } = usePage();
  const { cardTexts, itemTexts, playerTexts } = messages;
  const nameOf = useCardName();
  const owners = ownersOf(id);
  const count = owners.length || usersOf(id).length;
  if (!count) return null;
  const queen = queenCard(id);
  const nameOfNeeded = (card: number) =>
    isCardHidden(card)
      ? itemTexts.hidden.card
      : fill(itemTexts.card, { name: nameOf(card) });
  return (
    <SourceGroup icon="play" title={cardTexts.winFrom} count={count}>
      {owners.length > 0 ? (
        <ul class={placeStyles.entries}>
          {hiddenLast(owners, isPlayerHidden).map((player) => (
            <PlayerEntry key={player.number} player={player} />
          ))}
        </ul>
      ) : (
        <p>
          {fill(cardTexts.users, { count })}{' '}
          <a class={detailStyles.link} href={PATHS[language].playerList}>
            {cardTexts.showPlayers}
          </a>
        </p>
      )}
      {queen && (
        <p class={styles.note}>
          {fill(cardTexts.queenHint, { card: nameOfNeeded(queen.needs) })}
        </p>
      )}
      {id === CHARACTER_RINOA && (
        <p class={styles.note}>{playerTexts.rinoaNote}</p>
      )}
    </SourceGroup>
  );
}

function PlayerEntry({ player }: { player: CardPlayer }) {
  const { language, messages } = usePage();
  const { cardTexts, playerTexts, zoneTexts } = messages;
  const { titleOf } = usePlayerTexts();
  const { chance, number } = player;
  const [from, to] = chance;
  const isHidden = isPlayerHidden(player);
  const chanceText =
    from === to
      ? fill(cardTexts.chance, { percent: to })
      : fill(cardTexts.chances, { from, to });
  return (
    <li>
      <PlayerPicture player={player} isHidden={isHidden} />
      <div>
        <Secret
          isHidden={isHidden}
          label={playerTexts.hidden}
          onReveal={() => revealPlayer(number)}
        >
          <a
            class={detailStyles.link}
            href={`${PATHS[language].playerList}#player-${number}`}
          >
            {titleOf(player)}
          </a>
        </Secret>
        <small>
          {isHidden
            ? zoneTexts.states[stateOfPlayer(player, storyPoint.value)]
            : chanceText}
        </small>
      </div>
    </li>
  );
}

interface EnemiesProps {
  icon: IconName;
  title: string;
  enemies: EnemyName[];
}

function Enemies({ icon, title, enemies }: EnemiesProps) {
  if (!enemies.length) return null;
  return (
    <SourceGroup icon={icon} title={title} count={enemies.length}>
      <EnemyLinks enemies={hiddenLast(enemies, isEnemyHidden)} />
    </SourceGroup>
  );
}

function Gifts({ id }: { id: number }) {
  const { itemTexts } = useMessages();
  const gifts = giftsOfCard(id);
  if (!gifts.length) return null;
  return (
    <SourceGroup icon="gift" title={itemTexts.giftOrFind} count={gifts.length}>
      <ul class={itemStyles.gifts}>
        {hiddenLast(gifts, ({ gift, periods }) =>
          isGiftHidden(gift, periods),
        ).map((source) => (
          <GiftEntry key={source.gift.id} card={id} {...source} />
        ))}
      </ul>
    </SourceGroup>
  );
}
