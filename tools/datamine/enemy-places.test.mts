import { expect, it } from 'vitest';
import places from '../../src/data/enemy-places.json' with { type: 'json' };
import zones from '../../src/data/zones.json' with { type: 'json' };
import { cardPictures } from './images.mts';
import { randomBattleStory } from './random-battles.mts';
import { ANY, atLeast, ranges } from './story.mts';

type Places = { periods: number[][]; zones: { id: number }[] }[];
const ALL = places as Record<string, Places>;
const DOLLET_MOUNTAIN = 100;
const TRAINING_CENTER = 78;
const MISSILE_BASE_SOLDIERS = [457, 483];

const periodsIn = (enemy: string, zone: number) =>
  ALL[enemy].find((group) => group.zones.some(({ id }) => id === zone))
    ?.periods;

it('the training center always has battles, until the last disc', () => {
  expect(periodsIn('grat', TRAINING_CENTER)).toEqual([[0, 3860]]);
});

it('the soldiers leave each place when the story changes', () => {
  expect(ALL['g-soldier'].flatMap(({ periods }) => periods)).toContainEqual(
    MISSILE_BASE_SOLDIERS,
  );
  expect(periodsIn('g-soldier', DOLLET_MOUNTAIN)).toEqual([[92, 125]]);
});

it('the bosses have no random battles', () => {
  for (const boss of ['ifrit', 'norg', 'adel', 'x-atm092'])
    expect(ALL[boss]).toEqual([]);
});

it('each place is a zone of the site', () => {
  const byId = new Map(zones.map((zone) => [zone.id, zone]));
  for (const groups of Object.values(ALL))
    for (const { periods, zones: own } of groups) {
      expect(periods.length).toBeGreaterThan(0);
      for (const { id } of own) expect(byId.has(id)).toBe(true);
    }
});

const instruction = (opcode: number, argument: number | null = null) => ({
  opcode,
  argument,
});
const script = (
  code: ReturnType<typeof instruction>[],
  masks: bigint[],
  method = 0,
) =>
  [
    { entity: 0, method, code, masks: new Map(masks.entries()) },
  ] as unknown as Parameters<typeof randomBattleStory>[0];

it('a field has random battles until a script of its entrance stops them', () => {
  const stop = instruction(0x6c);
  expect(randomBattleStory([])).toBe(ANY);
  expect(randomBattleStory(script([stop], [ANY]))).toBe(0n);
  expect(randomBattleStory(script([stop], [ANY], 4))).toBe(ANY);
  expect(ranges(randomBattleStory(script([stop], [atLeast(858)])))).toEqual([
    [0, 857],
  ]);
});

it('a condition that is not about the story does not stop the battles', () => {
  const code = [instruction(0x03, 2), instruction(0x6c)];
  expect(randomBattleStory(script(code, [ANY, ANY]))).toBe(ANY);
});

it('two cards use the two halves of one palette', () => {
  const header = 128600;
  const paletteSize = 0x700c;
  const file = Buffer.alloc(header + 8 + paletteSize + 12 + 1792 * 64);
  const image = file.subarray(header);
  image.write('10000000090000000c7000000003c800', 'hex');
  const colorOf = (index: number) => 20 + 2 * index;
  image.writeUInt16LE(31, colorOf(1));
  image.writeUInt16LE(31 << 10, colorOf(128 + 1));
  const pixels = image.subarray(8 + paletteSize + 12);
  pixels[0] = 1;
  pixels[64] = 1;
  const red = cardPictures(file, 1);
  image.writeUInt16LE(0, colorOf(128 + 1));
  expect(cardPictures(file, 1)).toEqual(red);
  const both = cardPictures(file, 2);
  image.writeUInt16LE(31, colorOf(128 + 1));
  expect(cardPictures(file, 2)).not.toEqual(both);
});
