import { expect, it } from 'vitest';
import { highlightedPieces, search } from './search';

const entries = ['Lista de magias', 'Hexadragón', 'Dragón Azul', 'Drago'].map(
  (text) => ({ text, place: '', href: text }),
);
const find = (query: string) => search(entries, query).map(({ text }) => text);

it('ignores accents and capital letters', () => {
  expect(find('DRAGON AZ')).toEqual(['Dragón Azul']);
});

it('puts the nearest results first', () => {
  expect(find('drago')).toEqual(['Drago', 'Dragón Azul', 'Hexadragón']);
});

it('finds the words in any order', () => {
  expect(find('mag lis')).toEqual(['Lista de magias']);
});

it('has no results without a query', () => {
  expect(find('  ')).toEqual([]);
});

it('finds words with missing letters or with small errors', () => {
  expect(find('hxdrgn')).toEqual(['Hexadragón']);
  expect(find('dargon')).toEqual(['Dragón Azul']);
  expect(find('lsita')).toEqual(['Lista de magias']);
  expect(find('xyz')).toEqual([]);
});

it('gives the pieces that match', () => {
  const [{ text, matches }] = search(entries, 'dragon az');
  expect(highlightedPieces(text, matches)).toEqual([
    { start: 0, text: 'Dragón Az', isMatch: true },
    { start: 9, text: 'ul', isMatch: false },
  ]);
});

it('finds the names in katakana with hiragana', () => {
  const names = ['ファイガ', 'ブリザド'].map((text) => ({
    text,
    place: '',
    href: text,
  }));
  expect(search(names, 'ぶりざ').map(({ text }) => text)).toEqual(['ブリザド']);
});
