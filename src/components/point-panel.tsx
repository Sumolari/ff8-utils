import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import {
  amountOf,
  DRAW_POINTS,
  type DrawPoint,
  drawPoint,
  type Position,
  stateOfPoint,
  visibilityOf,
} from '@/logic/draw-points';
import { MOVE_FIND } from '@/logic/guardian-forces';
import { MAP_TILES } from '@/logic/world-map';
import { areaOfPoint } from '@/logic/zones';
import {
  isZoneHidden,
  layout,
  openViewer,
  pointDetail,
  storyPoint,
} from '@/state/store';
import { AbilityLink } from './ability-name';
import { DetailActions, MapAction, SpellAction } from './detail-actions';
import detailStyles from './detail-panel.module.css';
import { StoryPeriods } from './enemy-story';
import { usePointName } from './marks';
import { TO_LIST } from './mention-link';
import { useMessages, usePage } from './messages-context';
import { HintIcon, PanelGroup } from './panel-group';
import { AreaLabel, PlaceLabel, PlaceLink, ZoneThumbnail } from './place-name';
import styles from './place-panel.module.css';
import { EnlargeButton, HiddenPicture, PlacePicture } from './place-picture';
import { RichText } from './rich-text';
import { SmallMap } from './world-map';

/** The details of the draw point that the user points at or touches. */
export function PointPanel() {
  const { zoneTexts } = useMessages();
  const point = pointDetail.shown.value;
  if (layout.value === 'phone') return null;
  if (point) return <PointDetails key={point} id={point} />;
  return (
    <div role="status" class="empty">
      <p class="empty-title">{zoneTexts.noPoint}</p>
      <p class="for-mouse">{zoneTexts.noPointMouse}</p>
      <p class="for-touch">{zoneTexts.noPointTouch}</p>
    </div>
  );
}

const MOST_OTHERS = 4;

interface Props {
  id: number;
  /** The map already shows the place of its points. */
  isOnMap?: boolean;
}

export function PointDetails({ id, isOnMap }: Props) {
  const { language, messages } = usePage();
  const { spells, zoneTexts } = messages;
  const paths = PATHS[language];
  const point = drawPoint(id);
  const { spell, tile, zone } = point;
  const state = stateOfPoint(point, storyPoint.value);
  const isLocked = isOnMap || pointDetail.locked.value === id;
  return (
    <div
      class={detailStyles.details}
      data-long
      data-single
      data-locked={isLocked || undefined}
    >
      <div class={detailStyles.heading}>
        <h3 tabIndex={-1}>{spells[spell]}</h3>
        <span class={styles.state} data-state={state}>
          {zoneTexts.longStates[state]}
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
          {!(isOnMap && tile) && <PointPicture point={point} />}
          <div class={styles.content}>
            <dl class={styles.where}>
              <dt>{zoneTexts.place}</dt>
              <dd class={styles.place}>
                <ZoneThumbnail zone={zone} />
                <PlaceLink zone={zone} />
              </dd>
              {tile ? (
                !isZoneHidden(zone) && (
                  <>
                    <dt>{zoneTexts.position}</dt>
                    <dd>
                      <TilePosition tile={tile} />
                    </dd>
                  </>
                )
              ) : (
                <>
                  <dt>{zoneTexts.zone}</dt>
                  <dd>
                    <AreaLabel area={areaOfPoint(point)} />
                  </dd>
                </>
              )}
            </dl>
            <Facts point={point} />
            <PanelGroup title={zoneTexts.story}>
              <StoryPeriods periods={point.periods} />
            </PanelGroup>
            <OtherPoints point={point} />
          </div>
        </div>
      </section>
      <DetailActions>
        {isOnMap ? (
          <a
            {...TO_LIST}
            class="button button-main"
            href={`${paths.pointList}#point-${id}`}
          >
            {zoneTexts.showInList}
          </a>
        ) : tile ? (
          <MapAction kind="point" id={id} />
        ) : (
          <a class="button button-main" href={`${paths.zoneList}#zone-${zone}`}>
            {zoneTexts.showZone}
          </a>
        )}
        <SpellAction spell={spell} />
      </DetailActions>
    </div>
  );
}

function TilePosition({ tile: [column, row] }: { tile: Position }) {
  const { zoneTexts } = useMessages();
  const [columns, rows] = MAP_TILES;
  return (
    <>
      {fill(zoneTexts.positionOf, { column: column + 1, row: row + 1 })}{' '}
      <small>{fill(zoneTexts.positionSize, { columns, rows })}</small>
    </>
  );
}

function PointPicture({ point }: { point: DrawPoint }) {
  const { zoneTexts } = useMessages();
  const nameOf = usePointName();
  const { id, pictures, tile, zone } = point;
  if (isZoneHidden(zone)) return <HiddenPicture zone={zone} />;
  if (tile)
    return (
      <div class={styles.map}>
        <SmallMap points={[id]} selected={id} />
        <EnlargeButton
          label={zoneTexts.enlargeMap}
          onClick={() =>
            openViewer({ type: 'map', title: nameOf(point), points: [id] })
          }
        />
      </div>
    );
  if (!pictures?.length) return null;
  return (
    <PlacePicture
      zone={zone}
      points={[id]}
      selected={id}
      firstScene={pictures[0].scene}
    />
  );
}

function Facts({ point }: { point: DrawPoint }) {
  const { itemTexts, zoneTexts } = useMessages();
  const visibility = visibilityOf(point);
  const { name, hint } = zoneTexts.visibilities[visibility];
  const amountHint = point.tile
    ? zoneTexts.amountHint
    : `${zoneTexts.amountHint} ${zoneTexts.halfHint}`;
  return (
    <>
      <dl class={styles.facts}>
        <div>
          <dt>{zoneTexts.visibility}</dt>
          <dd>
            <i class={styles.icon} data-icon={visibility} />
            {name}
            {visibility !== 'visible' && <HintIcon title={name} text={hint} />}
          </dd>
        </div>
        <div>
          <dt>{zoneTexts.amount}</dt>
          <dd>
            {amountOf(point)}
            <HintIcon title={zoneTexts.amount} text={amountHint} />
          </dd>
        </div>
        <div>
          <dt>{zoneTexts.refill}</dt>
          <dd>
            {point.refills && <i class={styles.icon} data-icon="refill" />}
            {point.refills ? zoneTexts.yes : zoneTexts.once}
          </dd>
        </div>
      </dl>
      {visibility === 'hidden' && (
        <p>
          <RichText
            text={itemTexts.ability}
            values={{ ability: <AbilityLink id={MOVE_FIND} /> }}
          />
        </p>
      )}
    </>
  );
}

function OtherPoints({ point }: { point: DrawPoint }) {
  const { language, messages } = usePage();
  const { areas, spells, zoneTexts } = messages;
  const area = areaOfPoint(point);
  const others = DRAW_POINTS.filter(
    (other) =>
      other.id !== point.id &&
      areaOfPoint(other) === area &&
      !isZoneHidden(other.zone),
  ).slice(0, MOST_OTHERS);
  if (!others.length || area === 'other') return null;
  return (
    <PanelGroup title={fill(zoneTexts.otherPoints, { area: areas[area] })}>
      <ul class={styles.entries}>
        {others.map((other) => (
          <li key={other.id}>
            <ZoneThumbnail zone={other.zone} />
            <div>
              <a
                class={detailStyles.link}
                href={`${PATHS[language].pointList}#point-${other.id}`}
              >
                {spells[other.spell]}
              </a>
              <small>
                <i class={styles.icon} data-icon={visibilityOf(other)} />
                <PlaceLabel zone={other.zone} isShort />
              </small>
            </div>
          </li>
        ))}
      </ul>
    </PanelGroup>
  );
}
