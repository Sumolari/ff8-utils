// Draw the places of the chocobo forests in which the whistles find something. See the README for the proof.
import { Disc, type DiscSource } from './disc.mts';
import { type FieldSections, loadFields } from './field.mts';
import { readView, type Vector } from './field-scenes.mts';

type Limits = [smallest: number, largest: number];
interface Area {
  x?: Limits;
  y?: Limits;
}
interface Forest {
  /** Where to use the ChocoZiner, in order, until only one chicobo is on the ground. */
  steps: Area[];
  /** Where a chocobo finds the hidden items after the user catches it. */
  items: Area;
}

const ANY = Number.POSITIVE_INFINITY;
const below = (value: number): Limits => [-ANY, value];
const above = (value: number): Limits => [value, ANY];

/** The limits come from the scripts, in the units of the field. The keys are the names of the fields. */
export const FORESTS: Record<string, Forest> = {
  cwwood1: {
    steps: [{ x: below(40), y: above(-550) }],
    items: { x: above(650), y: above(-300) },
  },
  cwwood2: {
    steps: [
      { x: [-350, -75], y: [-50, 400] },
      { x: [-350, -75], y: below(-50) },
    ],
    items: { x: below(-425), y: [0, 200] },
  },
  cwwood3: {
    steps: [{ y: [-2700, -2500] }],
    items: { y: above(300) },
  },
  cwwood5: {
    steps: [
      { x: below(-220), y: below(852) },
      { x: below(-220), y: [852, 1300] },
      { x: above(0), y: below(852) },
      { x: above(0), y: above(1300) },
      { x: [-220, 0], y: [852, 1300] },
    ],
    items: { x: above(300) },
  },
  cwwood6: {
    steps: [{ x: [450, 500], y: [850, 900] }],
    items: { x: above(200), y: [0, 135] },
  },
  cwwood7: {
    steps: [
      { x: [-445, 0], y: [-596, -118] },
      { x: [0, 280], y: [-918, -596] },
      { x: below(-445) },
    ],
    items: { x: above(710) },
  },
};

/** The disc whose files have all the forests. */
const FOREST_DISC = 3;
const FLOOR_HEADER = 4;
const TRIANGLE_SIZE = 24;
const CORNER_SIZE = 8;

/** The triangles of the ground on which the user can walk. */
function floorOf(id: Buffer): Vector[][] {
  return Array.from({ length: id.readUInt32LE(0) }, (_, triangle) =>
    [0, 1, 2].map((corner) => {
      const at = FLOOR_HEADER + triangle * TRIANGLE_SIZE + corner * CORNER_SIZE;
      return [0, 2, 4].map((offset) => id.readInt16LE(at + offset)) as Vector;
    }),
  );
}

/** Remove the part of a shape in which `distance` is negative. */
export function cut(shape: Vector[], distance: (place: Vector) => number) {
  return shape.flatMap((place, index) => {
    const next = shape[(index + 1) % shape.length];
    const [here, there] = [distance(place), distance(next)];
    const own = here >= 0 ? [place] : [];
    if (here * there >= 0) return own;
    const part = here / (here - there);
    const edge = place.map(
      (value, axis) => value + part * (next[axis] - value),
    );
    return [...own, edge as Vector];
  });
}

function partIn(shape: Vector[], { x, y }: Area) {
  return [x, y].reduce((left, limits, axis) => {
    if (!limits) return left;
    const [smallest, largest] = limits;
    return [
      (place: Vector) => place[axis] - smallest,
      (place: Vector) => largest - place[axis],
    ].reduce(
      (rest, distance) =>
        Number.isFinite(distance(shape[0])) ? cut(rest, distance) : rest,
      left,
    );
  }, shape);
}

/** Return the SVG path of an area on the picture of its field. */
function pathOf(parts: FieldSections, area: Area): string {
  const view = readView(parts);
  if (!view) throw new Error('A forest has no picture');
  return floorOf(parts.id)
    .map((triangle) => partIn(triangle, area))
    .filter((shape) => shape.length > 2)
    .map((shape) => {
      const marks = shape.map(view.exactMarkOf);
      if (marks.some(({ isBehind }) => isBehind))
        throw new Error('An area is behind the camera');
      return `M${marks.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
    })
    .join('');
}

export function chocoboForests(source: DiscSource) {
  const fields = [...loadFields(new Disc(source, FOREST_DISC)).values()];
  return Object.fromEntries(
    Object.entries(FORESTS).map(([name, { steps, items }]) => {
      const field = fields.find((other) => other.name === name);
      if (!field) throw new Error(`The disc has no field ${name}`);
      return [
        name,
        {
          steps: steps.map((area) => pathOf(field.parts, area)),
          items: pathOf(field.parts, items),
        },
      ];
    }),
  );
}
