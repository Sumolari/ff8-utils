import { describe, expect, it } from 'vitest';
import {
  amountOf,
  DRAW_POINTS,
  drawPoint,
  filterPoints,
  groupedPoints,
  POINT_FILTERS,
  pointsOfSpell,
  stateOfPoint,
  visibilityOf,
} from './draw-points';
import { SCENES, separateScenes } from './scenes';
import { stateAt } from './story';
import { positionOfEntry, regionAt, squaresOf, zoneAt } from './world-map';
import { REGION_TINTS } from './world-map.build';
import {
  enemiesOfRegion,
  filterZones,
  isAreaLater,
  parseEntry,
  pointsOfZone,
  REGIONS,
  ZONES,
  zoneOf,
} from './zones';

const LAST = 4050;

describe('a part of the story', () => {
  it.each([
    [0, 'later'],
    [65, 'now'],
    [150, 'later'],
    [315, 'now'],
    [LAST, 'gone'],
  ])('is at %i: %s', (story, state) => {
    expect(
      stateAt(
        [
          [65, 140],
          [315, 3860],
        ],
        story,
      ),
    ).toBe(state);
  });

  it('is in the future if the discs do not give it', () => {
    expect(stateAt([], LAST)).toBe('later');
  });
});

describe('the draw points', () => {
  it('have filters with all the points', () => {
    const count = (filter: (typeof POINT_FILTERS)[number]) =>
      filterPoints(filter, LAST).length;
    expect(POINT_FILTERS.slice(0, 4).map(count)).toEqual([227, 100, 127, 29]);
    expect(count('available')).toBe(
      DRAW_POINTS.filter((point) => stateOfPoint(point, LAST) === 'now').length,
    );
  });

  it('have an amount and a visibility', () => {
    const facts = (id: number) => [
      amountOf(drawPoint(id)),
      visibilityOf(drawPoint(id)),
    ];
    expect(facts(10)).toEqual(['6–15', 'visible']);
    expect(facts(1)).toEqual(['3–8', 'visible']);
    expect(facts(138)).toEqual(['1–2', 'invisible']);
    expect(filterPoints('hidden', LAST).map(visibilityOf)).toEqual(
      Array(29).fill('hidden'),
    );
  });

  it('of a spell are together if they are equal', () => {
    const points = pointsOfSpell('ultima');
    const groups = groupedPoints(points, LAST);
    expect(groups.flatMap((group) => group.points)).toHaveLength(points.length);
    expect(groups.length).toBeLessThan(points.length);
  });
});

describe('the zones', () => {
  it('have filters', () => {
    expect(filterZones('all')).toHaveLength(230);
    expect(filterZones('map')).toHaveLength(61);
    expect(filterZones('places')).toHaveLength(169);
  });

  it('contain each draw point one time', () => {
    const points = ZONES.flatMap(pointsOfZone).map(({ id }) => id);
    expect(points.toSorted((a, b) => a - b)).toEqual(
      DRAW_POINTS.map(({ id }) => id),
    );
  });

  it('have pictures that exist, and exits to other pictures', () => {
    for (const { scenes = [] } of ZONES)
      for (const scene of scenes) expect(SCENES[scene], scene).toBeDefined();
    for (const [name, { exits }] of Object.entries(SCENES))
      for (const { to, zone } of exits) {
        expect(to).not.toBe(name);
        if (!to) continue;
        expect(SCENES[to]).toBeDefined();
        expect(zoneOf(zone as number).scenes).toContain(to);
      }
  });

  it('have pictures with doors in the two directions', () => {
    const targets = (scene: string) => SCENES[scene].exits.map(({ to }) => to);
    expect(targets('bcport_1')).toEqual(['bcsaka_1', 'bcport_2']);
    expect(targets('bcport_2')).toEqual(['bcport_1']);
    expect(targets('bcsaka_1')).toContain('bcport_1');
    expect(targets('bcmin2_2')).toEqual(['bcmin2_1']);
  });

  it('have separate pictures only if no exit reaches them', () => {
    expect(separateScenes(83, 'bcmin2_2')).toEqual([]);
    expect(separateScenes(87, 'bcport_2')).toEqual([]);
    const isolated = ZONES.flatMap(({ id, scenes = [] }) =>
      scenes.length > 1 && !SCENES[scenes[0]].exits.length ? [id] : [],
    );
    for (const id of isolated) {
      const { scenes = [] } = zoneOf(id);
      expect(separateScenes(id, scenes[0])).toEqual(scenes.slice(1));
    }
  });

  it('have the marks of their exits on the picture', () => {
    for (const { size, exits } of Object.values(SCENES))
      for (const [x, y] of exits.flatMap(({ marks }) => marks)) {
        expect(x >= 0 && x <= size[0]).toBe(true);
        expect(y >= 0 && y <= size[1]).toBe(true);
      }
  });

  it('have an area that comes later only if all of it comes later', () => {
    expect(isAreaLater('dollet', 0)).toBe(true);
    expect(isAreaLater('dollet', 65)).toBe(false);
    expect(isAreaLater('ultimeciaCastle', 3860)).toBe(true);
  });

  it('have links with their number', () => {
    expect(parseEntry('zone-93')).toEqual({ kind: 'zone', id: 93 });
    expect(parseEntry('point-10')).toEqual({ kind: 'point', id: 10 });
    expect(parseEntry('zone-93-part-2')).toEqual({
      kind: 'zone',
      id: 93,
      scene: zoneOf(93).scenes?.[1],
    });
    expect(parseEntry('zone-93-part-99')).toEqual({ kind: 'zone', id: 93 });
    for (const name of ['zone-0', 'point-999', 'zone-', 'ultima'])
      expect(parseEntry(name)).toBeUndefined();
  });
});

describe('the map of the world', () => {
  it('finds the zone and the region of a position', () => {
    const zone = zoneOf(17);
    expect(zoneAt([739, 769])?.id).toBe(zone.id);
    expect(regionAt([739, 769])).toBeDefined();
    expect(zoneAt([-1, 5])).toBeUndefined();
    expect(zoneAt([2048, 5])).toBeUndefined();
  });

  it('puts the points of the map on their zone', () => {
    for (const { id, tile, zone } of DRAW_POINTS) {
      const position = positionOfEntry(`point-${id}`);
      if (tile && position) expect(zoneAt(position)?.id).toBe(zone);
    }
  });

  it('has one square for the points that share it', () => {
    const ids = DRAW_POINTS.map(({ id }) => id);
    const squares = squaresOf(ids);
    expect(squares.flatMap(({ points }) => points)).toHaveLength(127);
    expect(new Set(squares.map(({ position }) => String(position))).size).toBe(
      squares.length,
    );
  });

  it('has different tints for the regions that touch', () => {
    const owner = new Map(
      REGIONS.flatMap(({ id, cells }) => cells.map((cell) => [cell, id])),
    );
    for (const [cell, id] of owner)
      for (const other of [owner.get(cell + 32), owner.get(cell + 1)])
        if (other !== undefined && other !== id)
          expect(REGION_TINTS[other]).not.toBe(REGION_TINTS[id]);
  });

  it('changes the enemies of Esthar after an event', () => {
    const esthar = REGIONS.find(({ later }) => later);
    if (!esthar) throw new Error('No region changes');
    expect(enemiesOfRegion(esthar, 1750).later).toBeDefined();
    const { later, now } = enemiesOfRegion(esthar, LAST);
    expect(later).toBeUndefined();
    const onRock = Object.entries(esthar.enemies).filter(([, grounds]) =>
      grounds.includes('rock'),
    );
    expect(Object.keys(now)).toEqual(
      expect.arrayContaining([
        ...Object.keys(esthar.later ?? {}),
        ...onRock.map(([enemy]) => enemy),
      ]),
    );
  });
});
