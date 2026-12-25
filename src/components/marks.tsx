import { fill } from '@/i18n/format';
import { type Language, PATHS } from '@/i18n/routes';
import {
  type DrawPoint,
  type Position,
  stateOfPoint,
} from '@/logic/draw-points';
import { type Exit, targetOf, zoneOf } from '@/logic/zones';
import { isZoneHidden, storyPoint } from '@/state/store';
import styles from './marks.module.css';
import { useMessages, usePage } from './messages-context';
import { PlaceLabel, usePlaceNames } from './place-name';
import { at, onMap } from './stage';
import stageStyles from './stage.module.css';

export const letterOf = (index: number) => String.fromCharCode(65 + index);

/** Returns a function that gives the name of a point, without a hidden place. */
export const usePointName = () => {
  const { spells, zoneTexts } = useMessages();
  const { nameOf } = usePlaceNames();
  return ({ spell, zone }: DrawPoint) =>
    isZoneHidden(zone)
      ? spells[spell]
      : fill(zoneTexts.pointAt, { spell: spells[spell], place: nameOf(zone) });
};

interface PointMarksProps {
  position: Position;
  points: DrawPoint[];
  selected?: number;
  /** Shows always the name of the selected point. The other names show below the pointer. */
  hasName?: boolean;
  /** Without it, the marks are only a part of the picture. */
  onSelect?: (id: number) => void;
  /** The marks go to the list of points. */
  hasLinks?: boolean;
}

/** A name that does not fit at the right of its mark goes to the left. */
const showInside = ({ currentTarget }: { currentTarget: Element }) => {
  const name = currentTarget.querySelector<HTMLElement>(`.${styles.name}`);
  const frame = currentTarget.closest(`.${stageStyles.frame}`);
  if (!name || !frame) return;
  delete name.dataset.flipped;
  if (name.getBoundingClientRect().right > frame.getBoundingClientRect().right)
    name.dataset.flipped = '';
};

/** The points at one place, next to each other. */
export function PointMarks({
  position,
  points,
  selected,
  hasName,
  onSelect,
  hasLinks,
}: PointMarksProps) {
  const { language, messages } = usePage();
  const { spells } = messages;
  const nameOf = usePointName();
  return (
    <span class={styles.marks} style={onMap(position)}>
      {points.map((point) => {
        const isSelected = point.id === selected;
        const isNow = stateOfPoint(point, storyPoint.value) === 'now';
        const mark = {
          class: styles.mark,
          onPointerEnter: showInside,
          'data-point': point.id,
          'data-selected': isSelected || undefined,
          'data-named': hasName || undefined,
          'data-dim': !isNow || undefined,
          children: <span class={styles.name}>{spells[point.spell]}</span>,
        };
        // The lists of points and of zones are the way to them with the keys.
        const action = { tabIndex: -1, 'aria-label': nameOf(point) };
        if (hasLinks)
          return (
            <a
              key={point.id}
              {...mark}
              {...action}
              draggable={false}
              href={`${PATHS[language].pointList}#point-${point.id}`}
            />
          );
        if (onSelect)
          return (
            <button
              key={point.id}
              type="button"
              {...mark}
              {...action}
              onClick={() => onSelect(point.id)}
            />
          );
        return <span key={point.id} {...mark} />;
      })}
    </span>
  );
}

const EDGE = 14;
const MAX_EDGE = 0.06;

interface ExitProps {
  zone: number;
  /** Shows another picture of the zone. Without it, its letters go to the list of zones. */
  onSelect?: (scene: string) => void;
}

/** Some exits are out of the picture, so their letters move to its edge. */
export function ExitMarks({
  exits,
  size,
  ...props
}: ExitProps & { exits: Exit[]; size: Position }) {
  const inside = (value: number, axis: 0 | 1) => {
    const edge = Math.min(EDGE, size[axis] * MAX_EDGE);
    return Math.min(size[axis] - edge, Math.max(edge, value));
  };
  return (
    <>
      {exits.flatMap((exit, index) =>
        exit.marks.map(([x, y]) => (
          <ExitMark
            key={`${x} ${y}`}
            {...props}
            exit={exit}
            index={index}
            position={[inside(x, 0), inside(y, 1)]}
          />
        )),
      )}
    </>
  );
}

export const partOf = (zone: number, scene: string) =>
  (zoneOf(zone).scenes ?? []).indexOf(scene) + 1;

/** The list of zones opens the zone at this picture. */
export const zonePathOf = (language: Language, zone: number, scene: string) =>
  `${PATHS[language].zoneList}#zone-${zone}-part-${partOf(zone, scene)}`;
export const mapPathOf = (language: Language, zone: number) =>
  `${PATHS[language].map}${zoneOf(zone).center ? `#zone-${zone}` : ''}`;

function ExitMark({
  exit,
  index,
  position,
  zone,
  onSelect,
}: ExitProps & { exit: Exit; index: number; position: Position }) {
  const { language, messages } = usePage();
  const { zoneTexts } = messages;
  const target = targetOf(exit, zone);
  const canChange = target.kind === 'part' && onSelect;
  const mark = {
    class: styles.exit,
    // The line of pictures below is the way to the exits with the keys.
    tabIndex: -1,
    'data-placed': '',
    style: at(position),
    onPointerEnter: showInside,
    children: (
      <>
        <span class="visually-hidden">
          {fill(zoneTexts.exit, { letter: letterOf(index) })}{' '}
        </span>
        <span aria-hidden="true">{letterOf(index)}</span>
        <span class={styles.name}>
          {target.kind === 'map' && zoneTexts.mapCell}
          {target.kind === 'part' &&
            fill(zoneTexts.part, { number: partOf(zone, target.scene) })}
          {target.kind === 'zone' && <PlaceLabel zone={target.zone} isShort />}
        </span>
      </>
    ),
  };
  if (canChange)
    return (
      <button type="button" {...mark} onClick={() => onSelect(target.scene)} />
    );
  return (
    <a
      {...mark}
      draggable={false}
      href={
        target.kind === 'map'
          ? mapPathOf(language, zone)
          : zonePathOf(language, target.zone, target.scene)
      }
    />
  );
}

/** The letter of an exit on its small picture. */
export function ExitLetter({ index }: { index: number }) {
  return (
    <span aria-hidden="true" class={styles.exit}>
      {letterOf(index)}
    </span>
  );
}
