import { describe, expect, it } from 'vitest';
import { Element } from '@/models/element';
import {
  cellAt,
  handAt,
  paintedScreen,
  photographed,
  type Version,
} from '@/test/painted-match';
import {
  boardOf,
  type Corners,
  findScreen,
  type Picture,
  type ReadingProgress,
  readMatch,
  screenOf,
} from './match-picture';
import { BACK_SIZE, symbolsFrom } from './match-symbols';

const blank = (width: number, height: number): Picture => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4).fill(128),
});
// The test environment does not decode images, so only the numbers and the marks are correct here.
const SYMBOLS = symbolsFrom({
  symbols: blank(256, 56),
  back: blank(BACK_SIZE, BACK_SIZE),
  cards: blank(11 * BACK_SIZE, 10 * BACK_SIZE),
});

const CARDS = [
  { id: 59, owner: 'player', at: cellAt(0), mark: 1 },
  { id: 63, owner: 'rival', at: cellAt(4), mark: -1 },
  { id: 18, owner: 'rival', at: cellAt(6) },
  // The hands go from the top to the bottom, because each card covers the one before.
  { id: 39, owner: 'player', at: handAt('player', 1) },
  { id: 99, owner: 'player', at: handAt('player', 0) },
  { id: 80, owner: 'rival', at: handAt('rival', 1) },
  { id: 43, owner: 'rival', at: handAt('rival', 0) },
] as const;

const rectangle = (x: number, y: number, w: number, h: number): Corners => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
const read = (picture: Picture) => {
  const corners = findScreen(picture, SYMBOLS);
  return corners && readMatch(picture, corners, SYMBOLS);
};

describe('a picture of a match', () => {
  it.each<[string, Version, Corners]>([
    ['a screenshot', 'original', rectangle(100, 0, 1066, 800)],
    ['a stretched screenshot', 'original', rectangle(0, 0, 1280, 800)],
    ['a small window', 'remastered', rectangle(300, 120, 640, 480)],
    [
      'a photo',
      'remastered',
      [
        [150, 90],
        [1100, 140],
        [1060, 700],
        [190, 760],
      ],
    ],
  ])('gives the cards of %s', (_, version, corners) => {
    const screen = paintedScreen([...CARDS], version);
    const match = read(photographed(screen, corners, 1280, 800));
    const cells = match?.cells.map(({ card, mark }) =>
      card ? [card.id, card.owner, mark] : null,
    );
    expect(cells).toEqual([
      [59, 'player', 1],
      null,
      null,
      null,
      [63, 'rival', -1],
      null,
      [18, 'rival', undefined],
      null,
      null,
    ]);
    expect(match?.hands.player.map((card) => card?.id)).toEqual([99, 39]);
    expect(match?.hands.rival.map((card) => card?.id)).toEqual([43, 80]);
  });

  it('tells its progress, which never goes back', () => {
    const screen = paintedScreen([...CARDS]);
    const picture = photographed(screen, rectangle(0, 0, 640, 480), 640, 480);
    const steps: ReadingProgress[] = [];
    const onProgress = (progress: ReadingProgress) => steps.push(progress);
    const corners = findScreen(picture, SYMBOLS, onProgress);
    if (!corners) throw new Error('no screen');
    readMatch(picture, corners, SYMBOLS, onProgress);
    const parts = steps.map(({ done }) => done);
    expect(parts).toEqual([...parts].sort((a, b) => a - b));
    expect(parts[0]).toBe(0);
    expect(parts.at(-1)).toBeLessThan(1);
    expect([...new Set(steps.map(({ stage }) => stage))]).toEqual([
      'searching',
      'aligning',
      'hands',
      'board',
    ]);
  });

  it.each([
    ['cold', [0.7, 0.85, 1.25]],
    ['warm', [1.15, 1, 0.8]],
  ])('gives the owners in a %s photo', (_, light) => {
    const screen = paintedScreen([...CARDS]);
    const data = screen.data.map((value, i) => value * (light[i % 4] ?? 1));
    const match = readMatch(
      { ...screen, data },
      rectangle(0, 0, screen.width, screen.height),
      SYMBOLS,
    );
    const owners = match.cells.flatMap(({ card }) => card?.owner ?? []);
    expect(owners).toEqual(['player', 'rival', 'rival']);
  });

  /** A photo of a television in a room with light, where the colors of the table change from the top to the bottom. */
  const televisionPhoto = () => {
    const screen = paintedScreen([...CARDS]);
    const { width, height, data } = screen;
    const table = data.slice(0, 3).join();
    const paint = (x: number, y: number, color: number[]) =>
      data.set(color, 4 * (y * width + x));
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const start = 4 * (y * width + x);
        const part = y / height;
        if (data.slice(start, start + 3).join() === table)
          paint(x, y, [150 + 20 * part, 130 - 90 * part, 40 - 16 * part]);
      }
    for (let y = 0; y < 17; y++)
      for (let x = Math.ceil(y / 2); x < 16 - y / 2; x++)
        paint(324 + x, 10 + y, [102, 231, 0]);
    const [left, top] = cellAt(5);
    for (const [x, y] of [
      [33, 27],
      [34, 32],
    ])
      for (let i = 0; i < 9; i++)
        paint(left + x + (i % 3), top + y + Math.floor(i / 3), [60, 20, 130]);
    const photo = photographed(
      screen,
      [
        [310, 330],
        [980, 330],
        [955, 830],
        [325, 795],
      ],
      1280,
      960,
    );
    const outside = photo.data.slice(0, 3).join();
    for (let start = 0; start < photo.data.length; start += 4)
      if (photo.data.slice(start, start + 3).join() === outside)
        photo.data.set([150, 155, 165], start);
    return photo;
  };

  it('gives the match of a television with a table that is red at the bottom', () => {
    const match = read(televisionPhoto());
    expect(match?.cells.flatMap(({ card }) => card?.id ?? [])).toEqual([
      59, 63, 18,
    ]);
    expect(match?.hands.player.map((card) => card?.id)).toEqual([99, 39]);
    expect(match?.hands.rival.map((card) => card?.id)).toEqual([43, 80]);
    expect(match?.turn).toBe('player');
    expect(match?.cells.map(({ element }) => element)).toEqual(
      Array.from({ length: 9 }, (_, cell) =>
        cell === 5 ? Element.poison : undefined,
      ),
    );
  });

  it.each<[Element, number[], (x: number, y: number) => boolean]>([
    [Element.water, [20, 80, 210], (x, y) => Math.hypot(x, y) < 5],
    [
      Element.ice,
      [20, 60, 200],
      (x, y) =>
        Math.hypot(x, y) < 3.5 ||
        (Math.hypot(x, y) < 8 && Math.min(Math.abs(x), Math.abs(y)) < 1),
    ],
    [Element.wind, [90, 180, 190], (x, y) => Math.hypot(x, y) < 6],
  ])('gives %s from the color of its symbol', (element, color, isIn) => {
    const screen = paintedScreen([...CARDS]);
    const [left, top] = cellAt(5);
    for (let y = -8; y < 8; y++)
      for (let x = -8; x < 8; x++)
        if (isIn(x + 0.5, y + 0.5))
          screen.data.set(
            color,
            4 * ((top + 30 + y) * screen.width + left + 32 + x),
          );
    const match = readMatch(
      screen,
      rectangle(0, 0, screen.width, screen.height),
      SYMBOLS,
    );
    expect(match.cells[5].element).toBe(element);
    expect(match.cells[7].element).toBeUndefined();
  });

  it('gives nothing without cards', () => {
    const table = paintedScreen([]);
    expect(
      findScreen(
        photographed(table, rectangle(0, 0, 640, 480), 640, 480),
        SYMBOLS,
      ),
    ).toBeNull();
  });

  it('has the same corners for the board and for the screen', () => {
    const screen: Corners = [
      [150, 90],
      [1100, 140],
      [1060, 700],
      [190, 760],
    ];
    const again = screenOf(boardOf(screen));
    for (const [index, [x, y]] of again.entries()) {
      expect(x).toBeCloseTo(screen[index][0]);
      expect(y).toBeCloseTo(screen[index][1]);
    }
  });
});

/** All the cards have different numbers, so the numbers are sufficient. */
it.each<Version>(['original', 'remastered'])(
  'reads the numbers of all the cards (%s)',
  (version) => {
    const ids = Array.from({ length: 110 }, (_, id) => id);
    for (let first = 0; first < ids.length; first += 9) {
      const group = ids.slice(first, first + 9);
      const screen = paintedScreen(
        group.map((id, cell) => ({ id, owner: 'player', at: cellAt(cell) })),
        version,
      );
      const { cells } = readMatch(
        photographed(screen, rectangle(0, 0, 800, 600), 800, 600),
        rectangle(0, 0, 800, 600),
        SYMBOLS,
      );
      expect(cells.flatMap(({ card }) => card?.id ?? [])).toEqual(group);
    }
  },
);
