import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { type CardPlayer, stateOfPlayer } from '@/logic/card-players';
import { isPlayerHidden, revealPlayer, storyPoint } from '@/state/store';
import detailStyles from './detail-panel.module.css';
import { PlayerPicture } from './giver-picture';
import { usePage } from './messages-context';
import { usePlayerTexts } from './player-name';
import { Secret } from './secret';

/** An entry of a list: a player that uses a unique card, with a link to the details. */
export function PlayerEntry({ player }: { player: CardPlayer }) {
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
