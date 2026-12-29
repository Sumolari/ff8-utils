import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import {
  type CardPlayer,
  playerOf,
  queenCardOf,
  rulesOf,
  stateOfPlayer,
  uniqueCardOf,
} from '@/logic/card-players';
import { cardsOfPlayer, levelOfCard } from '@/logic/cards';
import { zoneOf } from '@/logic/zones';
import {
  isCardHidden,
  isPlayerHidden,
  layout,
  openDeck,
  playerDetail,
  revealPlayer,
  storyPoint,
} from '@/state/store';
import { CardFace } from './card-face';
import detailStyles from './detail-panel.module.css';
import { StoryPeriods } from './enemy-story';
import { PlayerPicture } from './giver-picture';
import { CardName, useCardName } from './item-name';
import { MarkedPicture } from './marked-picture';
import { useMessages, usePage } from './messages-context';
import { PanelGroup } from './panel-group';
import { AreaLabel, PlaceLink, ZoneThumbnail } from './place-name';
import placeStyles from './place-panel.module.css';
import {
  Difficulties,
  ExplainedName,
  LevelBoxes,
  usePlayerTexts,
} from './player-name';
import styles from './player-panel.module.css';
import { QuestText } from './quest-text';
import { Secret } from './secret';

/** The details of the player that the user points at or touches. */
export function PlayerPanel() {
  const { playerTexts } = useMessages();
  const number = playerDetail.shown.value;
  if (layout.value === 'phone') return null;
  if (number) return <PlayerDetails key={number} number={number} />;
  return (
    <div role="status" class="empty">
      <p class="empty-title">{playerTexts.noPlayer}</p>
      <p class="for-mouse">{playerTexts.noPlayerMouse}</p>
      <p class="for-touch">{playerTexts.noPlayerTouch}</p>
    </div>
  );
}

export function PlayerDetails({ number }: { number: number }) {
  const { language, messages } = usePage();
  const { itemTexts, playerTexts, zoneTexts } = messages;
  const { nameOf, titleOf } = usePlayerTexts();
  const player = playerOf(number);
  const { chance, difficulties, levels, mark, periods, scene, zone } = player;
  const state = stateOfPlayer(player, storyPoint.value);
  const isHidden = isPlayerHidden(player);
  const [smallest, largest] = chance;
  const card = uniqueCardOf(player);
  const isDifferent =
    difficulties.length > 1 || (card !== undefined && smallest !== largest);
  const percent = smallest === largest ? largest : `${smallest}–${largest}`;
  return (
    <div
      class={detailStyles.details}
      data-long
      data-single
      data-locked={playerDetail.locked.value === number || undefined}
    >
      <div class={`${detailStyles.heading} ${styles.heading}`}>
        <PlayerPicture player={player} isHidden={isHidden} />
        <h3 tabIndex={-1}>
          <Secret
            isHidden={isHidden}
            label={playerTexts.hidden}
            onReveal={() => revealPlayer(number)}
          >
            {titleOf(player)}
          </Secret>
        </h3>
        <span class={placeStyles.state} data-state={state}>
          {zoneTexts.longStates[state]}
        </span>
      </div>
      <section
        class={detailStyles.scroller}
        data-scroll="y"
        aria-label={playerTexts.data}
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
                name={nameOf(player)}
              />
              <dl class={placeStyles.where}>
                <dt>{zoneTexts.place}</dt>
                <dd class={placeStyles.place}>
                  <ZoneThumbnail zone={zone} />
                  <PlaceLink zone={zone} />
                </dd>
                <dt>{zoneTexts.zone}</dt>
                <dd>
                  <AreaLabel area={zoneOf(zone).area} />
                </dd>
              </dl>
            </>
          )}
          <dl class={`${placeStyles.facts} ${styles.facts}`}>
            <div>
              <dt>{playerTexts.difficulty}</dt>
              <dd>
                <Difficulties player={player} />
              </dd>
            </div>
            <div>
              <dt>{playerTexts.highestLevel}</dt>
              <dd>{Math.max(...levels)}</dd>
            </div>
            {card !== undefined && !isHidden && (
              <div>
                <dt>{playerTexts.unique}</dt>
                <dd>{fill(itemTexts.percent, { percent })}</dd>
              </div>
            )}
          </dl>
          {isDifferent && <p>{playerTexts.changes}</p>}
          <PanelGroup title={playerTexts.levels}>
            <div class={styles.levels}>
              <LevelBoxes levels={levels} />
              <button
                type="button"
                class={styles.show}
                aria-haspopup="dialog"
                onClick={() => openDeck(number)}
              >
                {fill(playerTexts.showCards, {
                  count: cardsOfPlayer(player).length,
                })}
              </button>
            </div>
          </PanelGroup>
          {card !== undefined && !isHidden && (
            <UniqueCard player={player} card={card} />
          )}
          <Rules player={player} />
          <PanelGroup title={zoneTexts.story}>
            <StoryPeriods periods={periods} />
          </PanelGroup>
        </div>
      </section>
      {!isHidden && (
        <div class={`${detailStyles.actions} ${styles.actions}`}>
          <a
            class="button button-main"
            href={`${PATHS[language].solver}#player-${number}`}
          >
            {playerTexts.solveMatch}
          </a>
          <a class="button" href={`${PATHS[language].zoneList}#zone-${zone}`}>
            {zoneTexts.showZone}
          </a>
        </div>
      )}
    </div>
  );
}

const RINOA = 106;

function UniqueCard({ player, card }: { player: CardPlayer; card: number }) {
  const { language, messages } = usePage();
  const { itemTexts, playerTexts, queenTexts } = messages;
  const nameOf = useCardName();
  const [from, to] = player.chance;
  const level = levelOfCard(card);
  const queen = queenCardOf(player);
  return (
    <PanelGroup title={playerTexts.unique}>
      <div class={styles.unique}>
        <div class={styles.card}>
          <CardFace id={card} isHidden={isCardHidden(card)} />
        </div>
        <div>
          <CardName id={card} />
          <p>
            {from === to
              ? fill(playerTexts.uniqueText, { level, percent: to })
              : fill(playerTexts.uniqueRange, { level, from, to })}
          </p>
          {queen?.card === card && (
            <p>
              <QuestText
                text={fill(playerTexts.queenNote, {
                  card: isCardHidden(queen.needs)
                    ? itemTexts.hidden.card
                    : fill(itemTexts.card, { name: nameOf(queen.needs) }),
                })}
              />{' '}
              <a class={detailStyles.link} href={PATHS[language].queen}>
                {queenTexts.show}
              </a>
            </p>
          )}
          {card === RINOA && <p>{playerTexts.rinoaNote}</p>}
        </div>
      </div>
    </PanelGroup>
  );
}

function Rules({ player }: { player: CardPlayer }) {
  const { playerTexts } = useMessages();
  const { one, ...rules } = playerTexts.rules;
  return (
    <>
      <PanelGroup
        title={player.rules ? playerTexts.ownRules : playerTexts.regionRules}
      >
        <ul class={styles.rules}>
          {rulesOf(player).map((rule) => (
            <li key={rule}>
              <ExplainedName {...rules[rule]} />
            </li>
          ))}
        </ul>
      </PanelGroup>
      <PanelGroup title={playerTexts.tradeRule}>
        <ul class={styles.rules}>
          <li>
            <ExplainedName {...one} />
          </li>
        </ul>
        <p class={styles.hint}>
          {player.rules ? playerTexts.ownRulesHint : playerTexts.rulesHint}
        </p>
      </PanelGroup>
    </>
  );
}
