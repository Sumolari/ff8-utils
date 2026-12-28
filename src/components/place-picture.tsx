import { useId, useRef, useState } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { type DrawPoint, drawPoint, type Position } from '@/logic/draw-points';
import { imageSources } from '@/logic/image-sources';
import { SCENES, separateScenes } from '@/logic/scenes';
import { MAP_SIZE } from '@/logic/world-map';
import { type Exit, targetOf, zoneOf } from '@/logic/zones';
import { isZoneHidden, openViewer, revealZone } from '@/state/store';
import { InfoTip } from './info-tip';
import {
  ExitLetter,
  ExitMarks,
  letterOf,
  mapPathOf,
  PointMarks,
  partOf,
  zonePathOf,
} from './marks';
import { useMessages, usePage } from './messages-context';
import { PlaceLabel, usePlaceNames } from './place-name';
import styles from './place-picture.module.css';
import { StageImage, Still } from './stage';
import { WorldImage } from './world-map';

/** The points of a picture, together if they are at the same place. */
export const pointsAt = (scene: string, ids: number[]) =>
  [
    ...Map.groupBy(
      ids.flatMap((id) => {
        const point = drawPoint(id);
        const mark = point.pictures?.find(
          (picture) => picture.scene === scene,
        )?.mark;
        return mark ? [{ point, mark }] : [];
      }),
      ({ mark }) => String(mark),
    ).values(),
  ].map((own): { position: Position; points: DrawPoint[] } => ({
    position: own[0].mark,
    points: own.map(({ point }) => point),
  }));

interface SceneProps {
  scene: string;
  zone: number;
  points: number[];
  selected?: number;
  /** Shows the spell of the selected point. */
  hasName?: boolean;
  /** Shows another picture of the zone. Without it, the pictures of the zone go to the list of zones. */
  onSelect?: (scene: string) => void;
}

export function SceneContent({
  scene,
  zone,
  points,
  selected,
  hasName,
  onSelect,
}: SceneProps) {
  const { zoneTexts } = useMessages();
  const { nameOf } = usePlaceNames();
  const { size, exits } = SCENES[scene];
  return (
    <>
      <StageImage
        name={scene}
        size={size}
        label={fill(zoneTexts.picture, { place: nameOf(zone) })}
      />
      <ExitMarks exits={exits} size={size} zone={zone} onSelect={onSelect} />
      {pointsAt(scene, points).map(({ position, points: own }) => (
        <PointMarks
          key={own[0].id}
          position={position}
          points={own}
          selected={selected}
          hasName={hasName}
          hasLinks={!!onSelect}
        />
      ))}
    </>
  );
}

export function EnlargeButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      class={styles.enlarge}
      aria-label={label}
      title={label}
      onClick={onClick}
    />
  );
}

/** A tall picture has empty space at its sides. */
export const SMALLEST_RATIO = 1.45;

interface Props {
  zone: number;
  points: number[];
  selected?: number;
  firstScene: string;
  /** The user can see the other pictures of the zone here. */
  canChange?: boolean;
}

/** A picture of a place, and a line with the pictures around it. */
export function PlacePicture({
  zone,
  points,
  selected,
  firstScene,
  canChange,
}: Props) {
  const { zoneTexts } = useMessages();
  const [scene, setScene] = useState(firstScene);
  if (isZoneHidden(zone)) return <HiddenPicture zone={zone} />;
  const onSelect = canChange ? setScene : undefined;
  const { size } = SCENES[scene];
  const width = Math.max(size[0], size[1] * SMALLEST_RATIO);
  return (
    <div class={styles.picture}>
      <div class={styles.frame}>
        <Still image={size} part={[width, size[1]]}>
          <SceneContent
            scene={scene}
            zone={zone}
            points={points}
            selected={selected}
            onSelect={onSelect}
          />
        </Still>
        <EnlargeButton
          label={zoneTexts.enlargePicture}
          onClick={() =>
            openViewer({
              type: 'picture',
              scene,
              zone,
              points,
              isFixed: !canChange,
            })
          }
        />
      </div>
      <SceneStrip scene={scene} zone={zone} onSelect={onSelect} />
    </div>
  );
}

/** Takes the place of a picture or of a map that is a spoiler. */
export function HiddenPicture({ zone }: { zone: number }) {
  const { zoneTexts } = useMessages();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box}>
      <InfoTip
        id={id}
        text={zoneTexts.revealPlace}
        class={styles.hidden}
        onSelect={() => {
          // The picture replaces the button that has the focus.
          box.current?.closest('section')?.focus();
          revealZone(zone);
        }}
      >
        {zoneTexts.showPlace}
      </InfoTip>
    </div>
  );
}

interface StripProps {
  scene: string;
  zone: number;
  onSelect?: (scene: string) => void;
}

const MAP_PART: Position = [287, 187];

/** The present picture, the places after its exits and the pictures that no exit reaches. */
export function SceneStrip({ scene, zone, onSelect }: StripProps) {
  const { language, messages } = usePage();
  const { zoneTexts } = messages;
  const { exits } = SCENES[scene];
  const { center } = zoneOf(zone);
  const hasMapExit = exits.some(({ to }) => !to);
  const others = separateScenes(zone, scene);
  if (!exits.length && !others.length && !center) return null;
  return (
    <div class={styles.strips}>
      <ul class={styles.strip} aria-label={zoneTexts.parts}>
        <li aria-current="true">
          <SceneImage scene={scene} />
          <small>{zoneTexts.here}</small>
        </li>
        {exits.map((exit, index) => (
          <ExitCell
            key={exit.to ?? ''}
            exit={exit}
            index={index}
            zone={zone}
            onSelect={onSelect}
          />
        ))}
        {others.map((name) => {
          const cell = {
            'aria-label': fill(zoneTexts.part, { number: partOf(zone, name) }),
            children: <SceneImage scene={name} />,
          };
          return (
            <li key={name} data-separate>
              {onSelect ? (
                <button
                  type="button"
                  {...cell}
                  onClick={() => onSelect(name)}
                />
              ) : (
                <a {...cell} href={zonePathOf(language, zone, name)} />
              )}
            </li>
          );
        })}
        {!hasMapExit && center && (
          <li data-map>
            <MapCell zone={zone} />
          </li>
        )}
      </ul>
    </div>
  );
}

/** The largest cell of the strip. */
const CELL: Position = [112, 72];

function SceneImage({ scene }: { scene: string }) {
  const { size } = SCENES[scene];
  // The picture fills the height of the cell, so a wide picture is wider than it.
  const width = Math.floor((CELL[1] * size[0]) / size[1]);
  return (
    <span class={styles.cell}>
      <img
        loading="lazy"
        decoding="async"
        sizes={`${width}px`}
        {...imageSources(scene, size)}
        alt=""
      />
    </span>
  );
}

interface ExitCellProps {
  exit: Exit;
  index: number;
  zone: number;
  onSelect?: (scene: string) => void;
}

function ExitCell({ exit, index, zone, onSelect }: ExitCellProps) {
  const { language, messages } = usePage();
  const { zoneTexts } = messages;
  const label = (
    <span class="visually-hidden">
      {fill(zoneTexts.exit, { letter: letterOf(index) })}{' '}
    </span>
  );
  const letter = <ExitLetter index={index} />;
  const target = targetOf(exit, zone);
  if (target.kind === 'map')
    return (
      <li>
        {letter}
        <MapCell zone={zone} />
      </li>
    );
  const { scene, zone: next } = target;
  if (target.kind === 'part' && onSelect)
    return (
      <li>
        {letter}
        <button type="button" onClick={() => onSelect(scene)}>
          <SceneImage scene={scene} />
          {label}
        </button>
      </li>
    );
  return (
    <li>
      {letter}
      <a href={zonePathOf(language, next, scene)}>
        {isZoneHidden(next) ? (
          <span class={styles.cell} />
        ) : (
          <SceneImage scene={scene} />
        )}
        <small>
          {label}
          {target.kind === 'part' ? (
            fill(zoneTexts.part, { number: partOf(zone, scene) })
          ) : (
            <PlaceLabel zone={next} isShort />
          )}
        </small>
      </a>
    </li>
  );
}

function MapCell({ zone }: { zone: number }) {
  const { language, messages } = usePage();
  const { center } = zoneOf(zone);
  return (
    <a href={mapPathOf(language, zone)}>
      <span class={styles.cell}>
        <Still image={MAP_SIZE} center={center} part={MAP_PART} width={CELL[0]}>
          <WorldImage />
        </Still>
      </span>
      <small>{messages.zoneTexts.mapCell}</small>
    </a>
  );
}
