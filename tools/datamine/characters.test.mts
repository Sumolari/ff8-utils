import { expect, it } from 'vitest';
import { readCharacters } from './characters.mts';

const END_OF_TEXTURES = 0xffffffff;
const words = (...values: number[]) => {
  const out = Buffer.alloc(4 * values.length);
  for (const [i, value] of values.entries()) out.writeUInt32LE(value, 4 * i);
  return out;
};
const nameOf = (name: string, end: number) => [
  Buffer.from(name, 'latin1'),
  words(0, end),
];
const END_OF_PERSON = 0xeeeeeeee;
const END_OF_OBJECT = 7;

it('the table of a field has main characters, objects and persons', () => {
  const table = Buffer.concat([
    words(0x800, 0x1000, 0x800, 0xd0100009, 0),
    ...nameOf('d009', END_OF_PERSON),
    words(0x1800, 0x1000, 0x800, 0xa0728800, END_OF_TEXTURES, 0),
    ...nameOf('o085', END_OF_OBJECT),
    words(0x2800, 0x1000, 0x800, 0, 0x4220, END_OF_TEXTURES, 0),
    ...nameOf('p161', END_OF_PERSON),
  ]);
  const file = Buffer.concat([table, Buffer.alloc(0x800 - table.length)]);
  const found = readCharacters(file, () => Buffer.alloc(0));
  expect(found.map(({ name }) => name)).toEqual(['d009', 'o085', 'p161']);
});
