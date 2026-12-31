import enemyPlacesJson from '@/data/enemy-places.json';
import { ofEdition } from './edition';
import type { EnemyName } from './enemies';
import { type Period, type StoryState, stateAt } from './story';
import type { Ground } from './zones';

const data = ofEdition('enemy-places', enemyPlacesJson);

export interface EnemyZone {
  id: number;
  /** Only for the zones of the map of the world. */
  grounds?: Ground[];
}

/** The zones in which the player finds an enemy in random battles, in the same parts of the story. */
export interface EnemyPlaces {
  periods: Period[];
  zones: EnemyZone[];
}

const PLACES = data as unknown as Record<EnemyName, EnemyPlaces[]>;

const ORDER: StoryState[] = ['now', 'later', 'gone'];

/** The places of an enemy, first the ones of this part of the story. */
export const placesOfEnemy = (enemy: EnemyName, story: number) =>
  PLACES[enemy]
    .map((places) => ({ ...places, state: stateAt(places.periods, story) }))
    .sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
