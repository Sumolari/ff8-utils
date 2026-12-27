import { useEffect, useId, useMemo, useState } from 'preact/hooks';
import { type CardPlayer, PLAYERS, uniqueCardOf } from '@/logic/card-players';
import { normalize } from '@/logic/search';
import { byArea, zoneOf } from '@/logic/zones';
import { playerPickerOpen, rivalPlayer, selectPlayer } from '@/state/solver';
import { isCardHidden, isPlayerHidden, isZoneHidden } from '@/state/store';
import { CardPicture } from './card-picture';
import { useCloseDialog } from './dialog';
import { DialogWindow } from './dialog-window';
import { PlayerPicture } from './giver-picture';
import { ItemIcon } from './item-icon';
import { useCardName } from './item-name';
import { useMessages } from './messages-context';
import pickerStyles from './picker.module.css';
import { PickerField } from './picker-field';
import { AreaLabel, PlaceLabel, usePlaceNames } from './place-name';
import { LevelBoxes, usePlayerTexts } from './player-name';
import styles from './player-picker.module.css';
import { HiddenName } from './secret';

/** The list from which the user selects the player of the match. */
export function PlayerPicker() {
  const { solverTexts } = useMessages();
  return (
    <DialogWindow
      open={playerPickerOpen}
      title={solverTexts.player}
      class={pickerStyles.dialog}
    >
      <PlayerSearch />
    </DialogWindow>
  );
}

/** The words of a player that the user can search. A spoiler has no words. */
const useSearchText = () => {
  const { areas, playerTexts } = useMessages();
  const { nameOf } = usePlayerTexts();
  const { nameOf: nameOfPlace } = usePlaceNames();
  const nameOfCard = useCardName();
  return (player: CardPlayer) => {
    if (isPlayerHidden(player)) return '';
    const card = uniqueCardOf(player);
    const { difficulties, isCheater, zone } = player;
    const words = [
      nameOf(player),
      ...(isZoneHidden(zone)
        ? []
        : [nameOfPlace(zone), areas[zoneOf(zone).area]]),
      ...(card === undefined || isCardHidden(card) ? [] : [nameOfCard(card)]),
      ...difficulties.map((level) => playerTexts.difficulties[level].name),
      ...(isCheater ? [playerTexts.cheater.name] : []),
    ];
    return normalize(words.join(' '));
  };
};

function PlayerSearch() {
  const { solverTexts, ui } = useMessages();
  const id = useId();
  const close = useCloseDialog();
  const textOf = useSearchText();
  const [query, setQuery] = useState('');
  const words = normalize(query.trim()).split(/\s+/).filter(Boolean);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the names do not change while the dialog is open.
  const texts = useMemo(
    () => new Map(PLAYERS.map((player) => [player.number, textOf(player)])),
    [],
  );
  const players = PLAYERS.filter(({ number }) =>
    words.every((word) => texts.get(number)?.includes(word)),
  );
  const groups = byArea(players, ({ zone }) => zoneOf(zone).area);
  /** The entries in the order of the list. Null is "any player". */
  const entries: (number | null)[] = [
    ...(words.length ? [] : [null]),
    ...groups.flatMap(({ entries: list }) => list.map(({ number }) => number)),
  ];
  const [active, setActive] = useState(() =>
    Math.max(0, entries.indexOf(rivalPlayer.value)),
  );
  const optionId = (number: number | null) => `${id}-${number ?? 'any'}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the dialog opens.
  useEffect(
    () =>
      document
        .getElementById(optionId(entries[active]))
        ?.scrollIntoView({ block: 'center' }),
    [],
  );

  const choose = (number: number | null) => {
    if (number !== rivalPlayer.value) selectPlayer(number);
    close();
  };
  const optionOf = (player: CardPlayer | null) => {
    const number = player?.number ?? null;
    return (
      // biome-ignore lint/a11y/useKeyWithClickEvents: the keys are in the search field.
      <div
        key={number}
        id={optionId(number)}
        role="option"
        tabIndex={-1}
        class={pickerStyles.option}
        data-player={number ?? 'any'}
        data-active={entries[active] === number || undefined}
        aria-selected={rivalPlayer.value === number}
        onPointerMove={() => setActive(entries.indexOf(number))}
        onClick={() => choose(number)}
      >
        <PlayerSummary player={player} hasDetails />
      </div>
    );
  };

  return (
    <>
      <PickerField
        label={solverTexts.searchPlayer}
        listId={id}
        options={entries.map(optionId)}
        active={active}
        query={query}
        onQuery={setQuery}
        onActive={setActive}
        onChoose={(index) => choose(entries[index])}
      />
      <div
        id={id}
        role="listbox"
        aria-label={ui.searchResults}
        class={pickerStyles.list}
        data-scroll="y"
      >
        {!words.length && optionOf(null)}
        {groups.map(({ area, entries: list }) => (
          // biome-ignore lint/a11y/useSemanticElements: the group is a part of a list box.
          <div key={area} role="group" aria-labelledby={`${id}-${area}`}>
            <p id={`${id}-${area}`} class={pickerStyles.area}>
              <AreaLabel area={area} />
            </p>
            {list.map(optionOf)}
          </div>
        ))}
      </div>
      {!entries.length && (
        <p role="status" class={pickerStyles.none}>
          {solverTexts.noPlayers}
        </p>
      )}
    </>
  );
}

interface SummaryProps {
  /** Null is "any player". */
  player: CardPlayer | null;
  /** Shows also the difficulty and the unique card. */
  hasDetails?: boolean;
}

/** The picture, the name, the place and the levels of a player. */
export function PlayerSummary({ player, hasDetails }: SummaryProps) {
  const { itemTexts, playerTexts, solverTexts } = useMessages();
  const { nameOf } = usePlayerTexts();
  const nameOfCard = useCardName();
  if (!player)
    return (
      <>
        <span aria-hidden="true" class={styles.any}>
          <ItemIcon name="play" />
        </span>
        <span class={pickerStyles.name}>
          {solverTexts.anyPlayer}
          <small>{solverTexts.anyPlayerHint}</small>
        </span>
      </>
    );
  const isHidden = isPlayerHidden(player);
  const card = uniqueCardOf(player);
  const isCardShown = card !== undefined && !isHidden && !isCardHidden(card);
  const levels = player.difficulties.map(
    (level) => playerTexts.difficulties[level].name,
  );
  if (player.isCheater) levels.push(playerTexts.cheater.name);
  return (
    <>
      <PlayerPicture player={player} isHidden={isHidden} isPlain />
      <span class={pickerStyles.name}>
        <span>
          {isHidden ? (
            <HiddenName label={playerTexts.hidden} />
          ) : (
            nameOf(player)
          )}
        </span>
        <small>
          <PlaceLabel zone={player.zone} />
        </small>
      </span>
      <span class={styles.facts}>
        <LevelBoxes levels={player.levels} />
        {hasDetails && <small>{levels.join(' · ')}</small>}
      </span>
      {hasDetails && (
        <span class={styles.card}>
          {card !== undefined && (
            <>
              <CardPicture id={card} isHidden={!isCardShown} />
              <span class="visually-hidden">
                {isCardShown ? nameOfCard(card) : itemTexts.hidden.card}
              </span>
            </>
          )}
        </span>
      )}
    </>
  );
}
