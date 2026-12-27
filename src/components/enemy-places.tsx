import { useState } from 'preact/hooks';
import { fill } from '@/i18n/format';
import type { EnemyName } from '@/logic/enemies';
import { type EnemyPlaces, placesOfEnemy } from '@/logic/enemy-places';
import type { StoryState } from '@/logic/story';
import { storyPoint } from '@/state/store';
import styles from './enemy-places.module.css';
import { StoryPeriods } from './enemy-story';
import { useFormats, useMessages } from './messages-context';
import { PlaceLink, ZoneThumbnail } from './place-name';
import placeStyles from './place-panel.module.css';

/** A longer list starts closed. */
const VISIBLE_ZONES = 6;

/** The zones with random battles against the enemy, together with their parts of the story. */
export function EnemyPlacesList({ enemy }: { enemy: EnemyName }) {
  const { ui } = useMessages();
  const groups = placesOfEnemy(enemy, storyPoint.value);
  if (!groups.length) return <p>{ui.noRandomBattles}</p>;
  return (
    <ul class={styles.groups}>
      {groups.map((group) => (
        <PlaceGroup key={JSON.stringify(group.periods)} {...group} />
      ))}
    </ul>
  );
}

function PlaceGroup({
  periods,
  zones,
  state,
}: EnemyPlaces & { state: StoryState }) {
  const { grounds: groundNames, ui, zoneTexts } = useMessages();
  const { formatList } = useFormats();
  const [isOpen, setIsOpen] = useState(false);
  const isLong = zones.length > VISIBLE_ZONES;
  const visible = isOpen ? zones : zones.slice(0, VISIBLE_ZONES);
  return (
    <li data-state={state}>
      <div class={styles.heading}>
        <StoryPeriods periods={periods} hasNow={false} />
        <span class={styles.state}>{zoneTexts.states[state]}</span>
      </div>
      <ul
        class={placeStyles.entries}
        data-dim={state === 'now' ? undefined : true}
      >
        {visible.map(({ id, grounds }) => (
          <li key={id}>
            <ZoneThumbnail zone={id} />
            <div>
              <PlaceLink zone={id} />
              {grounds && (
                <small>
                  {formatList(grounds.map((ground) => groundNames[ground]))}
                </small>
              )}
            </div>
          </li>
        ))}
      </ul>
      {isLong && (
        <button
          type="button"
          class={styles.more}
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen
            ? ui.showFewerPlaces
            : fill(ui.showAllPlaces, { count: zones.length })}
        </button>
      )}
    </li>
  );
}
