import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { playerOf, uniqueCardOf } from '@/logic/card-players';
import { cardsOfPlayer, levelOfCard } from '@/logic/cards';
import {
  deckOpen,
  deckPlayer,
  isCardHidden,
  isPlayerHidden,
} from '@/state/store';
import { Album, AlbumGroup, CardTile } from './card-album';
import styles from './deck-dialog.module.css';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import { PlayerPicture } from './giver-picture';
import { useMessages, usePage } from './messages-context';
import { usePlayerTexts } from './player-name';

/** All the cards that a player can use. */
export function DeckDialog() {
  const { cardTexts, playerTexts } = useMessages();
  const { titleOf } = usePlayerTexts();
  if (deckPlayer.value === null) return null;
  const player = playerOf(deckPlayer.value);
  const isHidden = isPlayerHidden(player);
  const title = fill(playerTexts.cardsOf, {
    player: isHidden ? playerTexts.hidden : titleOf(player),
  });
  const [from, to] = player.chance;
  const unique = uniqueCardOf(player);
  const levels = Map.groupBy(cardsOfPlayer(player), ({ id }) =>
    levelOfCard(id),
  );
  return (
    <DialogWindow open={deckOpen} title={title} class={styles.dialog}>
      <DialogBody class={styles.body}>
        <div class={styles.player}>
          <PlayerPicture player={player} isHidden={isHidden} />
          <p>{playerTexts.deckHint}</p>
        </div>
        <Album>
          {unique !== undefined && !isHidden && (
            <AlbumGroup
              title={playerTexts.unique}
              note={
                from === to
                  ? fill(playerTexts.inGames, { percent: to })
                  : fill(playerTexts.inGamesRange, { from, to })
              }
            >
              <Entry id={unique} />
            </AlbumGroup>
          )}
          {[...levels].map(([level, cards]) => (
            <AlbumGroup key={level} title={fill(cardTexts.level, { level })}>
              {cards.map(({ id }) => (
                <Entry key={id} id={id} />
              ))}
            </AlbumGroup>
          ))}
        </Album>
      </DialogBody>
      <DialogActions autofocus />
    </DialogWindow>
  );
}

function Entry({ id }: { id: number }) {
  const { language } = usePage();
  const isHidden = isCardHidden(id);
  return (
    <li>
      {isHidden ? (
        <div>
          <CardTile id={id} isHidden />
        </div>
      ) : (
        <a href={`${PATHS[language].cardList}#card-${id}`}>
          <CardTile id={id} isHidden={false} />
        </a>
      )}
    </li>
  );
}
