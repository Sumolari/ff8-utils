import { useId } from 'preact/hooks';
import { collatorOf, fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { playersOfZone } from '@/logic/card-players';
import {
  amountOf,
  type DrawPoint,
  stateOfPoint,
  visibilityOf,
} from '@/logic/draw-points';
import { itemOf } from '@/logic/items';
import { shopsOfZone } from '@/logic/shops';
import { pointsOfZone, type Zone, zoneOf } from '@/logic/zones';
import {
  isPlayerHidden,
  isZoneHidden,
  layout,
  linkedScene,
  openViewer,
  revealPlayer,
  storyPoint,
  zoneDetail,
} from '@/state/store';
import { DetailActions, MapAction } from './detail-actions';
import detailStyles from './detail-panel.module.css';
import { EnemyLinks } from './enemy-link';
import { StoryPeriods } from './enemy-story';
import { PlayerPicture } from './giver-picture';
import { InfoTip } from './info-tip';
import { ItemIcon } from './item-icon';
import { ItemLink, useItemName } from './item-name';
import { hiddenLast, ShopEntry } from './item-panel';
import { TO_LIST } from './mention-link';
import { useFormats, useMessages, usePage } from './messages-context';
import { PanelGroup } from './panel-group';
import { AreaLabel, PlaceTitle, usePlaceNames } from './place-name';
import styles from './place-panel.module.css';
import { EnlargeButton, HiddenPicture, PlacePicture } from './place-picture';
import { LevelBoxes, usePlayerTexts } from './player-name';
import { Secret } from './secret';
import { SmallMap } from './world-map';

/** The details of the zone that the user points at or touches. */
export function ZonePanel() {
  const { zoneTexts } = useMessages();
  const zone = zoneDetail.shown.value;
  if (layout.value === 'phone') return null;
  if (zone) return <ZoneDetails key={zone} id={zone} />;
  return (
    <div role="status" class="empty">
      <p class="empty-title">{zoneTexts.noZone}</p>
      <p class="for-mouse">{zoneTexts.noZoneMouse}</p>
      <p class="for-touch">{zoneTexts.noZoneTouch}</p>
    </div>
  );
}

interface Props {
  id: number;
  /** The picture that a link names. */
  scene?: string | null;
  /** The map already shows the place of its zones. */
  isOnMap?: boolean;
}

export function ZoneDetails({ id, scene = linkedScene.value, isOnMap }: Props) {
  const { language, messages } = usePage();
  const { zoneTexts } = messages;
  const nameOf = useItemName();
  const zone = zoneOf(id);
  const paths = PATHS[language];
  const points = pointsOfZone(zone);
  const isHidden = isZoneHidden(id);
  const isLocked = isOnMap || zoneDetail.locked.value === id;
  const items = zone.items.toSorted((a, b) =>
    collatorOf(language).compare(nameOf(a), nameOf(b)),
  );
  const shops = shopsOfZone(id);
  return (
    <div
      class={detailStyles.details}
      data-long
      data-single
      data-locked={isLocked || undefined}
    >
      <div class={detailStyles.heading}>
        <PlaceTitle zone={id} />
        <span class={detailStyles.where}>
          <AreaLabel area={zone.area} />
        </span>
      </div>
      <section
        class={detailStyles.scroller}
        data-scroll="y"
        aria-label={zoneTexts.data}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls this area.
        tabIndex={0}
      >
        <div class={styles.content}>
          {!(isOnMap && zone.cells) && (
            <ZonePicture zone={zone} scene={scene} />
          )}
          <div class={styles.content}>
            <PanelGroup title={zoneTexts.visit}>
              <StoryPeriods periods={zone.periods} />
            </PanelGroup>
            {points.length > 0 && (
              <PanelGroup title={zoneTexts.points}>
                <ul class={styles.points}>
                  {points.map((point) => (
                    <PointEntry key={point.id} point={point} />
                  ))}
                </ul>
              </PanelGroup>
            )}
            {!isHidden && (
              <>
                <PanelGroup title={zoneTexts.enemies}>
                  {zone.enemies.length ? (
                    <EnemyLinks enemies={zone.enemies} />
                  ) : (
                    <p>{zoneTexts.noEnemies}</p>
                  )}
                </PanelGroup>
                {items.length > 0 && (
                  <PanelGroup title={zoneTexts.items}>
                    <ul class={styles.points}>
                      {items.map((item) => (
                        <li key={item}>
                          <ItemIcon name={itemOf(item).kind} />
                          <ItemLink id={item} />
                        </li>
                      ))}
                    </ul>
                  </PanelGroup>
                )}
                {shops.length > 0 && (
                  <PanelGroup title={zoneTexts.shops}>
                    <ul class={styles.entries}>
                      {shops.map((shop) => (
                        <ShopEntry key={shop.id} shop={shop} isInZone />
                      ))}
                    </ul>
                  </PanelGroup>
                )}
                <CardPlayers zone={id} />
              </>
            )}
          </div>
        </div>
      </section>
      <Actions zone={zone} paths={paths} isOnMap={isOnMap} />
    </div>
  );
}

function Actions({
  zone: { center, id },
  paths,
  isOnMap,
}: {
  zone: Zone;
  paths: Record<'zoneList', string>;
  isOnMap?: boolean;
}) {
  const { zoneTexts } = useMessages();
  if (!center) return null;
  return (
    <DetailActions>
      {isOnMap ? (
        <a
          {...TO_LIST}
          class="button button-main"
          href={`${paths.zoneList}#zone-${id}`}
        >
          {zoneTexts.showInList}
        </a>
      ) : (
        <MapAction kind="zone" id={id} />
      )}
    </DetailActions>
  );
}

function ZonePicture({
  zone,
  scene: linked,
}: {
  zone: Zone;
  scene: string | null;
}) {
  const { zoneTexts } = useMessages();
  const { nameOf } = usePlaceNames();
  const { cells, id, points, scenes } = zone;
  if (isZoneHidden(id)) return <HiddenPicture zone={id} />;
  if (cells)
    return (
      <div class={styles.map}>
        <SmallMap points={points} zone={id} hasLinks />
        <EnlargeButton
          label={zoneTexts.enlargeMap}
          onClick={() =>
            openViewer({ type: 'map', title: nameOf(id), points, zone: id })
          }
        />
      </div>
    );
  if (!scenes?.length) return null;
  const firstScene = scenes.find((scene) => scene === linked) ?? scenes[0];
  return (
    <PlacePicture
      key={firstScene}
      zone={id}
      points={points}
      firstScene={firstScene}
      canChange
    />
  );
}

function PointEntry({ point }: { point: DrawPoint }) {
  const { language, messages } = usePage();
  const { spells, zoneTexts } = messages;
  const { formatList } = useFormats();
  const id = useId();
  const visibility = visibilityOf(point);
  const { name, hint } = zoneTexts.visibilities[visibility];
  const isNow = stateOfPoint(point, storyPoint.value) === 'now';
  return (
    <li data-dim={!isNow || undefined}>
      <InfoTip id={id} label={name} text={hint} class={styles.iconButton}>
        <i class={styles.icon} data-icon={visibility} />
      </InfoTip>
      <span>
        <a
          class={detailStyles.link}
          href={`${PATHS[language].pointList}#point-${point.id}`}
        >
          {spells[point.spell]}
        </a>{' '}
        <small>
          {formatList([
            fill(zoneTexts.spells, { amount: amountOf(point) }),
            point.refills ? zoneTexts.refills : zoneTexts.onlyOnce,
          ])}
        </small>
      </span>
    </li>
  );
}

function CardPlayers({ zone }: { zone: number }) {
  const { language, messages } = usePage();
  const { playerTexts, zoneTexts } = messages;
  const { nameOf } = usePlayerTexts();
  const players = playersOfZone(zone);
  if (!players.length) return null;
  return (
    <PanelGroup title={zoneTexts.cards}>
      <ul class={styles.players}>
        {hiddenLast(players, isPlayerHidden).map((player) => (
          <li key={player.number}>
            <PlayerPicture player={player} isHidden={isPlayerHidden(player)} />
            <Secret
              isHidden={isPlayerHidden(player)}
              label={playerTexts.hidden}
              onReveal={() => revealPlayer(player.number)}
            >
              <a
                class={detailStyles.link}
                href={`${PATHS[language].playerList}#player-${player.number}`}
              >
                {nameOf(player)}
              </a>
            </Secret>
            <LevelBoxes levels={player.levels} />
          </li>
        ))}
      </ul>
    </PanelGroup>
  );
}
