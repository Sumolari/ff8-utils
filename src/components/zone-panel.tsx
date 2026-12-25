import { useId } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import {
  amountOf,
  type DrawPoint,
  stateOfPoint,
  visibilityOf,
} from '@/logic/draw-points';
import { pointsOfZone, type Zone, zoneOf } from '@/logic/zones';
import {
  isZoneHidden,
  layout,
  linkedScene,
  openViewer,
  storyPoint,
  zoneDetail,
} from '@/state/store';
import detailStyles from './detail-panel.module.css';
import { EnemyLinks } from './enemy-link';
import { StoryPeriods } from './enemy-story';
import { InfoTip } from './info-tip';
import { useMessages, usePage } from './messages-context';
import { PanelGroup } from './panel-group';
import { AreaLabel, PlaceTitle, usePlaceNames } from './place-name';
import styles from './place-panel.module.css';
import { EnlargeButton, HiddenPicture, PlacePicture } from './place-picture';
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
  /** The map already shows the place of its zones. */
  isOnMap?: boolean;
}

export function ZoneDetails({ id, isOnMap }: Props) {
  const { language, messages } = usePage();
  const { items, zoneTexts } = messages;
  const zone = zoneOf(id);
  const paths = PATHS[language];
  const points = pointsOfZone(zone);
  const isHidden = isZoneHidden(id);
  const isLocked = isOnMap || zoneDetail.locked.value === id;
  const itemNames = [
    ...new Set(
      zone.items.map((item) => (items as Record<string, string>)[item]),
    ),
  ].sort((a, b) => a.localeCompare(b, language));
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
          {!(isOnMap && zone.cells) && <ZonePicture zone={zone} />}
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
                {itemNames.length > 0 && (
                  <PanelGroup title={zoneTexts.items}>
                    <p>{itemNames.join(', ')}</p>
                  </PanelGroup>
                )}
                <Shops zone={zone} />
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
  paths: Record<'map' | 'zoneList', string>;
  isOnMap?: boolean;
}) {
  const { zoneTexts } = useMessages();
  if (!center) return null;
  return (
    <div class={detailStyles.actions}>
      <a
        class="button button-main"
        href={`${isOnMap ? paths.zoneList : paths.map}#zone-${id}`}
      >
        {isOnMap ? zoneTexts.showInList : zoneTexts.showOnMap}
      </a>
    </div>
  );
}

function ZonePicture({ zone }: { zone: Zone }) {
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
  const firstScene =
    scenes.find((scene) => scene === linkedScene.value) ?? scenes[0];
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
          {[
            fill(zoneTexts.spells, { amount: amountOf(point) }),
            point.refills ? zoneTexts.refills : zoneTexts.onlyOnce,
          ].join(', ')}
        </small>
      </span>
    </li>
  );
}

function Shops({ zone: { cards, shops } }: { zone: Zone }) {
  const { zoneTexts } = useMessages();
  const textOf = (texts: { one: string; other: string }, count: number) =>
    count ? [fill(count === 1 ? texts.one : texts.other, { count })] : [];
  const texts = [
    ...textOf(zoneTexts.shopCount, shops),
    ...textOf(zoneTexts.playerCount, cards),
  ];
  if (!texts.length) return null;
  return (
    <PanelGroup title={zoneTexts.shopsAndCards}>
      <p>{texts.join(', ')}</p>
    </PanelGroup>
  );
}
