import { useComputed } from '@preact/signals';
import {
  type CardPlayer,
  filterPlayers,
  PLAYER_FILTERS,
  stateOfPlayer,
  uniqueCardOf,
} from '@/logic/card-players';
import { byArea, zoneOf } from '@/logic/zones';
import {
  isCardHidden,
  isPlayerHidden,
  layout,
  openDeck,
  playerDetail,
  playerFilter,
  storyPoint,
} from '@/state/store';
import { CardPicture } from './card-picture';
import { FilterTabs } from './filter-tabs';
import { PlayerPicture } from './giver-picture';
import { useCardName } from './item-name';
import { useMessages } from './messages-context';
import { AreaLabel, PlaceLabel, ZoneThumbnail } from './place-name';
import tableStyles from './places-table.module.css';
import styles from './player-list-page.module.css';
import { Difficulties, LevelBoxes, usePlayerTexts } from './player-name';
import { PlayerPanel } from './player-panel';
import { HiddenName } from './secret';
import pageStyles from './table-page.module.css';
import { useRevealLocked } from './use-reveal-locked';
import { Window } from './window';

export function PlayerListPage() {
  const { mentionTexts, pages, playerTexts } = useMessages();
  return (
    <main class={pageStyles.page} data-details="long">
      <Window title={pages.playerList} class={pageStyles.list}>
        <FilterTabs
          filters={PLAYER_FILTERS}
          selected={playerFilter}
          names={playerTexts.filters}
          countOf={(filter) => filterPlayers(filter, storyPoint.value).length}
        />
        <PlayerTable />
      </Window>
      <Window title={mentionTexts.player} class={pageStyles.panel}>
        <PlayerPanel />
      </Window>
    </main>
  );
}

const COLUMNS = [
  'place',
  'levels',
  'unique',
  'difficulty',
  'available',
] as const;

function PlayerTable() {
  const { playerTexts } = useMessages();
  const ref = useRevealLocked<number, HTMLTableElement>(playerDetail);
  const filter = playerFilter.value;
  const players = filterPlayers(filter, storyPoint.value);
  return (
    <div key={filter} class={tableStyles.scroller} data-scroll="y">
      <table ref={ref} class={`${tableStyles.table} ${styles.table}`}>
        <thead>
          <tr>
            <th scope="col">{playerTexts.player}</th>
            {COLUMNS.map((column) => (
              <th key={column} scope="col">
                {playerTexts.columns[column]}
              </th>
            ))}
          </tr>
        </thead>
        {byArea(players, ({ zone }) => zoneOf(zone).area).map(
          ({ area, entries }) => (
            <tbody key={area}>
              <tr class={tableStyles.area}>
                <th scope="rowgroup" colSpan={COLUMNS.length + 1}>
                  <AreaLabel area={area} /> <small>{entries.length}</small>
                </th>
              </tr>
              {entries.map((player) => (
                <PlayerRow key={player.number} player={player} />
              ))}
            </tbody>
          ),
        )}
      </table>
      {!players.length && (
        <p role="status" class="empty">
          {playerTexts.noEntries}
        </p>
      )}
    </div>
  );
}

function PlayerRow({ player }: { player: CardPlayer }) {
  const { playerTexts, zoneTexts } = useMessages();
  const { nameOf } = usePlayerTexts();
  const { levels, number, zone } = player;
  const isSelected = useComputed(
    () => playerDetail.shown.value === number,
  ).value;
  const isLocked = useComputed(
    () => playerDetail.locked.value === number,
  ).value;
  const isPhone = layout.value === 'phone';
  const isHidden = isPlayerHidden(player);
  const state = stateOfPlayer(player, storyPoint.value);
  return (
    <tr
      data-name={number}
      data-dim={state !== 'now' || undefined}
      data-selected={isSelected || undefined}
      onClick={() => playerDetail.toggleLock(number)}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') playerDetail.preview(number);
      }}
    >
      <th scope="row">
        <div class={styles.name}>
          <PlayerPicture player={player} isHidden={isHidden} isInList />
          <button type="button" aria-pressed={isPhone ? undefined : isLocked}>
            {isHidden ? (
              <HiddenName label={playerTexts.hidden} />
            ) : (
              nameOf(player)
            )}
          </button>
        </div>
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
      <td data-column="levels">
        {isPhone ? (
          <LevelBoxes levels={levels} />
        ) : (
          <button
            type="button"
            class={styles.levels}
            aria-haspopup="dialog"
            onClick={(event) => {
              // The row does not change its selection.
              event.stopPropagation();
              openDeck(number);
            }}
          >
            <LevelBoxes levels={levels} />
          </button>
        )}
      </td>
      <td data-column="unique">
        <UniqueCard card={uniqueCardOf(player)} isOfHiddenPlayer={isHidden} />
      </td>
      <td data-column="difficulty">
        <Difficulties player={player} isInList />
      </td>
      <td data-column="available">{zoneTexts.states[state]}</td>
    </tr>
  );
}

interface UniqueCardProps {
  card?: number;
  isOfHiddenPlayer: boolean;
}

/** The card of a hidden player is also a spoiler, but the list tells that there is one. */
function UniqueCard({ card, isOfHiddenPlayer }: UniqueCardProps) {
  const { itemTexts } = useMessages();
  const nameOf = useCardName();
  if (card === undefined) return <>–</>;
  const isHidden = isOfHiddenPlayer || isCardHidden(card);
  return (
    <span>
      <CardPicture id={card} isHidden={isHidden} />
      <span>
        {isHidden ? <HiddenName label={itemTexts.hidden.card} /> : nameOf(card)}
      </span>
    </span>
  );
}
