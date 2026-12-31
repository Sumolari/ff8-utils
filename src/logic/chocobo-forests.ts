import chocoboForestsJson from '@/data/chocobo-forests.json';
import chocoboRoutesJson from '@/data/chocobo-routes.json';
import type { Position } from './draw-points';
import { ofEdition } from './edition';
import { GIFTS, type Gift } from './items';
import type { Period } from './story';
import { zoneAt } from './world-map';
import { CHOCOBO_FOREST, ENTRANCES, type Entrance } from './zones';

const routes = ofEdition('chocobo-routes', chocoboRoutesJson);

const data = ofEdition('chocobo-forests', chocoboForestsJson);

/** A place of a forest in which the user plays a whistle, in the pixels of its picture. */
export interface ForestArea {
  /** The SVG path of the area. */
  path: string;
  /** A point in the area. The line from the label goes to it. */
  target: Position;
  label: Position;
}
type Marks = [target: Position, label: Position];

interface ForestView {
  id: ForestId;
  scene: keyof typeof data;
  /** The zone of the world map with the forest. */
  place: number;
  /** The part of the picture with all the areas. */
  corner: Position;
  part: Position;
  steps: Marks[];
  items: Marks;
}
export type ForestId =
  'beginner' | 'basics' | 'roaming' | 'solitude' | 'fun' | 'enclosed';

const VIEWS: ForestView[] = [
  {
    id: 'beginner',
    scene: 'cwwood1',
    place: 26,
    corner: [150, 70],
    part: [240, 150],
    steps: [
      [
        [232, 140],
        [215, 100],
      ],
    ],
    items: [
      [337, 138],
      [337, 100],
    ],
  },
  {
    id: 'basics',
    scene: 'cwwood2',
    place: 27,
    corner: [90, 60],
    part: [240, 150],
    steps: [
      [
        [205, 133],
        [215, 88],
      ],
      [
        [205, 155],
        [225, 185],
      ],
    ],
    items: [
      [143, 137],
      [118, 100],
    ],
  },
  {
    id: 'roaming',
    scene: 'cwwood3',
    place: 32,
    corner: [0, 80],
    part: [320, 340],
    steps: [
      [
        [191, 369],
        [110, 390],
      ],
    ],
    items: [
      [170, 119],
      [170, 98],
    ],
  },
  {
    id: 'solitude',
    scene: 'cwwood6',
    place: 61,
    corner: [80, 40],
    part: [200, 125],
    steps: [
      [
        [168.4, 88.1],
        [150, 65],
      ],
    ],
    items: [
      [190, 107],
      [225, 120],
    ],
  },
  {
    id: 'fun',
    scene: 'cwwood7',
    place: 56,
    corner: [0, 40],
    part: [400, 230],
    steps: [
      [
        [226, 148],
        [210, 105],
      ],
      [
        [273, 163],
        [290, 200],
      ],
      [
        [98, 139],
        [60, 190],
      ],
    ],
    items: [
      [365, 131],
      [380, 95],
    ],
  },
  {
    id: 'enclosed',
    scene: 'cwwood5',
    place: 52,
    corner: [0, 25],
    part: [300, 199],
    steps: [
      [
        [92, 160],
        [50, 150],
      ],
      [
        [115, 87],
        [80, 62],
      ],
      [
        [171, 108],
        [195, 138],
      ],
      [
        [172, 73],
        [184, 44],
      ],
      [
        [147, 86],
        [138, 48],
      ],
    ],
    items: [
      [206, 82],
      [234, 58],
    ],
  },
];

const entranceOf = (place: number) => {
  const { x, y, period } = ENTRANCES.find(
    (entrance) =>
      entrance.zone === CHOCOBO_FOREST &&
      zoneAt([entrance.x, entrance.y])?.id === place,
  ) as Entrance;
  return { position: [x, y] as Position, periods: [period] };
};

export interface Forest {
  id: ForestId;
  scene: string;
  place: number;
  /** On the map of the world. */
  position: Position;
  periods: Period[];
  center: Position;
  part: Position;
  /** Where to use the ChocoZiner, in order. */
  steps: ForestArea[];
  /** Where the chocobo finds the hidden items. */
  items: ForestArea;
  gift: Gift;
}

export const FORESTS = VIEWS.map(
  ({ id, scene, place, corner, part, steps, items }): Forest => ({
    id,
    scene,
    place,
    ...entranceOf(place),
    center: [corner[0] + part[0] / 2, corner[1] + part[1] / 2],
    part,
    steps: steps.map(([target, label], index) => ({
      path: data[scene].steps[index],
      target,
      label,
    })),
    items: { path: data[scene].items, target: items[0], label: items[1] },
    gift: GIFTS.find((gift) => gift.scene === scene && !gift.model) as Gift,
  }),
);

const GRANDIDI_FOREST = 41;
/** The forest in which a chicobo gives its card, after the user completes the other ones. */
export const SANCTUARY = {
  place: GRANDIDI_FOREST,
  position: entranceOf(GRANDIDI_FOREST).position,
  gift: GIFTS.find(({ id }) => id === 'chocobo-sanctuary') as Gift,
};
/** The points of the ways of a chocobo across the sea, from the forests to the Sanctuary, for a small map. */
const POINTS_PER_DOT = 2;
export const SANCTUARY_ROUTES = [
  ...new Map(
    Object.values(routes)
      // The ways share their last points, so each one counts from its end.
      .flatMap((points) =>
        points.toReversed().filter((_, index) => index % POINTS_PER_DOT === 0),
      )
      .map((point) => [point.join(), point as Position]),
  ).values(),
];
export const [{ card: CHICOBO_CARD }] = SANCTUARY.gift.cards ?? [];
