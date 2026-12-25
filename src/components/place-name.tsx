import { useId, useRef } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { type Area, ZONE_COLUMNS, ZONES, zoneCell } from '@/logic/zones';
import { isAreaHidden, isZoneHidden, revealZone } from '@/state/store';
import { InfoTip } from './info-tip';
import { useMessages, usePage } from './messages-context';
import styles from './place-name.module.css';

/** The parts of a name that do not only repeat the area. */
const OWN_NAMES = /presid|odine|lunagate|lunar gate|memorial/i;

/** Returns a function that gives the name of a zone. */
export const usePlaceNames = () => {
  const { places } = useMessages();
  const nameOf = (zone: number) => (places as Record<string, string>)[zone];
  /** The name for a place in the page that also shows the area. */
  const shortNameOf = (zone: number) => {
    const name = nameOf(zone);
    return OWN_NAMES.test(name)
      ? name
      : name.replace(/^.+?- /, '').replace(/, [^,]+$/, '');
  };
  return { nameOf, shortNameOf };
};

/** A small picture of a zone. It is only decoration: the name is next to it. */
export function ZoneThumbnail({
  zone,
  isHidden,
}: {
  zone: number;
  /** Something in the zone is a spoiler, although the zone is not. */
  isHidden?: boolean;
}) {
  if (isHidden || isZoneHidden(zone))
    return <span aria-hidden="true" class={styles.thumbnail} data-hidden />;
  const { column, row } = zoneCell(zone);
  return (
    <span
      aria-hidden="true"
      class={styles.thumbnail}
      style={{
        '--columns': ZONE_COLUMNS,
        '--column': column,
        '--row': row,
      }}
    />
  );
}

function HiddenPlace({ zone }: { zone: number }) {
  const { zoneTexts } = useMessages();
  const number = ZONES.findIndex(({ id }) => id === zone) + 1;
  return (
    <>
      <span class="visually-hidden">
        {fill(zoneTexts.hiddenPlace, { number })}
      </span>
      <span class={`hidden-name ${styles.hidden}`} />
    </>
  );
}

interface LabelProps {
  zone: number;
  isShort?: boolean;
}

/** The name of a zone, or a bar if the name is a spoiler. */
export function PlaceLabel({ zone, isShort }: LabelProps) {
  const { nameOf, shortNameOf } = usePlaceNames();
  if (isZoneHidden(zone)) return <HiddenPlace zone={zone} />;
  return <>{isShort ? shortNameOf(zone) : nameOf(zone)}</>;
}

/** The name of a zone in the heading of its details. A hidden name is a button that shows it. */
export function PlaceTitle({ zone }: { zone: number }) {
  const { zoneTexts } = useMessages();
  const id = useId();
  const title = useRef<HTMLHeadingElement>(null);
  return (
    <h3 ref={title} tabIndex={-1}>
      {isZoneHidden(zone) ? (
        <InfoTip
          id={id}
          text={zoneTexts.revealPlace}
          class={styles.reveal}
          onSelect={() => {
            title.current?.focus();
            revealZone(zone);
          }}
        >
          <HiddenPlace zone={zone} />
        </InfoTip>
      ) : (
        <PlaceLabel zone={zone} isShort />
      )}
    </h3>
  );
}

export function AreaLabel({ area }: { area: Area }) {
  const { areas, zoneTexts } = useMessages();
  if (!isAreaHidden(area)) return <>{areas[area]}</>;
  return (
    <>
      <span class="visually-hidden">{zoneTexts.hiddenArea}</span>
      <span class={`hidden-name ${styles.hidden}`} />
    </>
  );
}

/** A link to the details of a zone. A hidden name is a button that shows it. */
export function PlaceLink({ zone, isShort }: LabelProps) {
  const { language, messages } = usePage();
  const id = useId();
  const isRevealed = useRef(false);
  if (isZoneHidden(zone))
    return (
      <InfoTip
        id={id}
        text={messages.zoneTexts.revealPlace}
        class={styles.reveal}
        onSelect={() => {
          isRevealed.current = true;
          revealZone(zone);
        }}
      >
        <HiddenPlace zone={zone} />
      </InfoTip>
    );
  return (
    <a
      // The link replaces the button that had the focus.
      ref={(link) => {
        if (!link || !isRevealed.current) return;
        isRevealed.current = false;
        link.focus();
      }}
      class={styles.link}
      href={`${PATHS[language].zoneList}#zone-${zone}`}
    >
      <PlaceLabel zone={zone} isShort={isShort} />
    </a>
  );
}
