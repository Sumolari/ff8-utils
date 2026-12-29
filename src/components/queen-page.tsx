import type { ComponentChildren } from 'preact';
import { fill } from '@/i18n/format';
import type { CardPlayer } from '@/logic/card-players';
import { cardOf, giftsOfCard, ownersOf } from '@/logic/cards';
import {
  LAST_CLUB,
  LAST_QUEEN,
  PAINTER_SON,
  QUEEN_ROUTES,
  QUEST_END,
  QUEST_STEPS,
  RINOA_EXCHANGE,
} from '@/logic/queen-quest';
import { isCardHidden } from '@/state/store';
import { CardFace } from './card-face';
import { EnemyLinks } from './enemy-link';
import { StoryPeriods } from './enemy-story';
import rulesStyles from './game-rules-page.module.css';
import { CardName } from './item-name';
import { useFormats, useMessages } from './messages-context';
import { PlaceLink, ZoneThumbnail } from './place-name';
import placeStyles from './place-panel.module.css';
import { PlayerEntry } from './player-entry';
import styles from './queen-page.module.css';
import { QuestText } from './quest-text';
import { Window } from './window';

export function QueenPage() {
  const { queenTexts } = useMessages();
  return (
    <main class={rulesStyles.page} data-scroll="y">
      <div class={rulesStyles.blocks}>
        <p>
          <QuestText text={queenTexts.intro} />
        </p>
        <Window title={queenTexts.rules} class={rulesStyles.rule}>
          <ul class={styles.facts}>
            {queenTexts.ruleList.map((text) => (
              <li key={text}>
                <QuestText text={text} />
              </li>
            ))}
          </ul>
        </Window>
        <Window title={queenTexts.order} class={rulesStyles.rule}>
          <Paragraphs texts={queenTexts.orderText} />
          <ol class={styles.steps}>
            {QUEST_STEPS.map(({ needs, card, story }, index) => (
              <li key={card}>
                <h3>{fill(queenTexts.step, { number: index + 1 })}</h3>
                <Exchange needs={needs} card={card}>
                  <Row title={queenTexts.when}>
                    <StoryPeriods periods={[[story, QUEST_END]]} />
                  </Row>
                  <Row title={queenTexts.source}>
                    <Sources card={needs} />
                  </Row>
                  <Row title={queenTexts.newOwner}>
                    <Players players={ownersOf(card)} />
                  </Row>
                </Exchange>
              </li>
            ))}
          </ol>
        </Window>
        <Window title={queenTexts.recover} class={rulesStyles.rule}>
          <Paragraphs texts={queenTexts.recoverText} />
          <Players players={[PAINTER_SON]} />
        </Window>
        <Window title={queenTexts.travel} class={rulesStyles.rule}>
          <Paragraphs texts={queenTexts.travelText} />
          <Routes />
        </Window>
        <Window title={queenTexts.lastDisc} class={rulesStyles.rule}>
          <Paragraphs texts={queenTexts.lastDiscText} />
          <Players players={[LAST_QUEEN]} />
          <Paragraphs texts={queenTexts.clubText} />
          <Players players={LAST_CLUB} />
        </Window>
        <Window title={queenTexts.similar} class={rulesStyles.rule}>
          <Paragraphs texts={queenTexts.similarText} />
          <Exchange needs={RINOA_EXCHANGE.needs} card={RINOA_EXCHANGE.card}>
            <Row title={queenTexts.source}>
              <Sources card={RINOA_EXCHANGE.needs} />
            </Row>
            <Row title={queenTexts.loseTo}>
              <Players players={RINOA_EXCHANGE.winners} />
            </Row>
            <Row title={queenTexts.recoverFrom}>
              <Players players={RINOA_EXCHANGE.keepers} />
            </Row>
          </Exchange>
        </Window>
      </div>
    </main>
  );
}

const Paragraphs = ({ texts }: { texts: string[] }) => (
  <>
    {texts.map((text) => (
      <p key={text} class={styles.text}>
        <QuestText text={text} />
      </p>
    ))}
  </>
);

interface ExchangeProps {
  needs: number;
  card: number;
  children: ComponentChildren;
}

/** The card that the user loses, the one that a player gets, and the data of the exchange. */
function Exchange({ needs, card, children }: ExchangeProps) {
  const { queenTexts } = useMessages();
  return (
    <div class={styles.exchange}>
      <div class={styles.cards}>
        <ExchangedCard id={needs} title={queenTexts.lose} />
        <span aria-hidden="true" class={styles.arrow} />
        <ExchangedCard id={card} title={queenTexts.win} />
      </div>
      <dl class={styles.data}>{children}</dl>
    </div>
  );
}

function ExchangedCard({ id, title }: { id: number; title: string }) {
  return (
    <div class={styles.card}>
      <small>{title}</small>
      <CardFace id={id} isHidden={isCardHidden(id)} />
      <CardName id={id} />
    </div>
  );
}

interface RowProps {
  title: string;
  children: ComponentChildren;
}

const Row = ({ title, children }: RowProps) => (
  <div>
    <dt>{title}</dt>
    <dd>{children}</dd>
  </div>
);

const Players = ({ players }: { players: CardPlayer[] }) => (
  <ul class={`${placeStyles.entries} ${styles.players}`}>
    {players.map((player) => (
      <PlayerEntry key={player.number} player={player} />
    ))}
  </ul>
);

/** The players, the enemies and the places that give a card. */
function Sources({ card }: { card: number }) {
  const { cardTexts, itemTexts } = useMessages();
  const { drop } = cardOf(card);
  const owners = ownersOf(card);
  const gifts = giftsOfCard(card);
  return (
    <>
      {owners.length > 0 && <Players players={owners} />}
      {drop.length > 0 && (
        <>
          <small>{cardTexts.dropFrom}</small>
          <EnemyLinks enemies={drop} />
        </>
      )}
      {gifts.length > 0 && (
        <>
          <small>{itemTexts.giftOrFind}</small>
          <ul class={placeStyles.entries}>
            {gifts.map(({ gift }) => (
              <li key={gift.id}>
                <ZoneThumbnail zone={gift.zone} />
                <div>
                  <PlaceLink zone={gift.zone} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** The regions to which the Queen can go from each region. */
function Routes() {
  const { itemTexts, queenTexts } = useMessages();
  const { formatNumber } = useFormats();
  return (
    <table class={styles.routes}>
      <thead>
        <tr>
          <th scope="col">{queenTexts.from}</th>
          <th scope="col">{queenTexts.to}</th>
        </tr>
      </thead>
      <tbody>
        {QUEEN_ROUTES.map(({ from, to }) => (
          <tr key={from.number}>
            <th scope="row">
              <div class={styles.origin}>
                <ZoneThumbnail zone={from.zone} />
                <PlaceLink zone={from.zone} />
              </div>
            </th>
            <td>
              <ul>
                {to.map(({ queen, percent }) => (
                  <li key={queen.number}>
                    <b>
                      {fill(itemTexts.percent, {
                        percent: formatNumber(percent),
                      })}
                    </b>
                    <ZoneThumbnail zone={queen.zone} />
                    <PlaceLink zone={queen.zone} />
                  </li>
                ))}
              </ul>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
