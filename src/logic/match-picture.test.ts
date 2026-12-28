import { describe, expect, it } from 'vitest';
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
