import { fill } from '@/i18n/format';
import {
  amountOf,
  groupedPoints,
  type PointGroup,
  type Position,
  pointsOfSpell,
  visibilityOf,
} from '@/logic/draw-points';
import { MAP_SIZE, positionOfTile } from '@/logic/world-map';
import { SCENES } from '@/logic/zones';
import type { SpellName } from '@/models/spell';
import { isZoneHidden, openViewer, storyPoint } from '@/state/store';
import detailStyles from './detail-panel.module.css';
import { useFormats, useMessages } from './messages-context';
import { PlaceLink } from './place-name';
import styles from './place-panel.module.css';
import { EnlargeButton, smallPictureOf } from './place-picture';
import { SourceTitle } from './source-title';
import { at, StageImage, Still } from './stage';
import { SmallMap, WorldImage } from './world-map';

/** All the draw points with a spell: first the ones that the player can use now. */
export function SpellPoints({ spell }: { spell: SpellName }) {
  const { spells, ui, zoneTexts } = useMessages();
  const points = pointsOfSpell(spell);
  if (!points.length) return null;
  const groups = groupedPoints(points, storyPoint.value);
  const inState = (state: PointGroup['state']) =>
    groups.filter((group) => group.state === state);
  const now = inState('now');
  const later = inState('later');
  const gone = inState('gone');
  const onMap = points
    .filter(({ tile, zone }) => tile && !isZoneHidden(zone))
    .map(({ id }) => id);
  return (
    <div class={detailStyles.points}>
      <SourceTitle
        icon="point"
        title={zoneTexts.points}
        count={points.length}
      />
      {onMap.length > 0 && (
        <div class={styles.map}>
          <SmallMap points={onMap} />
          <EnlargeButton
            label={zoneTexts.enlargeMap}
            onClick={() =>
              openViewer({
                type: 'map',
                title: fill(zoneTexts.spellPoints, { spell: spells[spell] }),
                points: onMap,
              })
            }
          />
        </div>
      )}
      {now.length ? <Groups groups={now} /> : <p>{zoneTexts.noneNow}</p>}
      {later.length > 0 && (
        <>
          <h5 class={styles.subtitle}>{ui.laterInStory}</h5>
          <Groups groups={later} isDim />
        </>
      )}
      {gone.length > 0 && (
        <>
          <h5 class={styles.subtitle}>{ui.earlierInStory}</h5>
          <Groups groups={gone} isDim />
        </>
      )}
    </div>
  );
}

interface GroupsProps {
  groups: PointGroup[];
  isDim?: boolean;
}

function Groups({ groups, isDim }: GroupsProps) {
  const { zoneTexts } = useMessages();
  const { formatList } = useFormats();
  return (
    <ul class={styles.entries} data-dim={isDim || undefined}>
      {groups.map(({ points }) => {
        const [first] = points;
        const visibility = visibilityOf(first);
        const text = [
          points.length > 1 &&
            fill(zoneTexts.pointCount, { count: points.length }),
          fill(zoneTexts.spells, { amount: amountOf(first) }),
          !first.refills && zoneTexts.onlyOnce,
        ].filter((part) => part !== false);
        return (
          <li key={first.id}>
            <PointThumbnail points={points} />
            <div>
              <PlaceLink zone={first.zone} />
              <small>
                <i class={styles.icon} data-icon={visibility} />
                <span class="visually-hidden">
                  {zoneTexts.visibilities[visibility].name}.{' '}
                </span>
                {formatList(text)}
              </small>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const RATIO = 56 / 44;
const PICTURE_HEIGHT = 230;
const MAP_HEIGHT = 150;
const MARGIN = 40;

/** The part of an image around some positions. */
const partAround = (
  positions: Position[],
  image: Position,
  smallest: number,
): { center: Position; part: Position } => {
  const axis = (index: 0 | 1) => {
    const values = positions.map((position) => position[index]);
    return { low: Math.min(...values), high: Math.max(...values) };
  };
  const [x, y] = [axis(0), axis(1)];
  const wanted = Math.max(
    smallest,
    y.high - y.low + MARGIN,
    (x.high - x.low + MARGIN) / RATIO,
  );
  const height = Math.min(wanted, image[1], image[0] / RATIO);
  return {
    center: [(x.low + x.high) / 2, (y.low + y.high) / 2],
    part: [height * RATIO, height],
  };
};

/** A small part of the map or of a picture, with its points. */
function PointThumbnail({ points }: { points: PointGroup['points'] }) {
  const [first] = points;
  if (isZoneHidden(first.zone))
    return <span aria-hidden="true" class={styles.thumbnail} />;
  const scene = first.pictures?.[0]?.scene;
  const image = scene ? SCENES[scene].size : MAP_SIZE;
  const marks = points.flatMap(({ pictures, tile }) => {
    if (tile) return [positionOfTile(tile)];
    const mark = pictures?.find((picture) => picture.scene === scene)?.mark;
    return mark ? [mark] : [];
  });
  const around = partAround(
    marks.length ? marks : [[image[0] / 2, image[1] / 2]],
    image,
    scene ? PICTURE_HEIGHT : MAP_HEIGHT,
  );
  return (
    <div aria-hidden="true" class={styles.thumbnail}>
      <Still image={image} {...around}>
        {scene ? (
          <StageImage source={smallPictureOf(scene)} size={image} />
        ) : (
          <WorldImage isSmall />
        )}
        {marks.map((mark) => (
          <i key={String(mark)} class={styles.dot} style={at(mark)} />
        ))}
      </Still>
    </div>
  );
}
