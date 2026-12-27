import type { EnemyName } from './enemies';
import type { GfName } from './guardian-forces';

export interface SearchEntry {
  text: string;
  /** The place of the entry in the site, for example "Spells". */
  place: string;
  href: string;
  enemy?: EnemyName;
  zone?: number;
  item?: number;
  card?: number;
  ability?: number;
  gf?: GfName;
}

/** The kinds of match, from the best one. */
enum Rank {
  equal,
  start,
  wordStart,
  inside,
  letters,
  typo,
}

interface Match {
  rank: Rank;
  /** The positions of the characters that match. */
  positions: number[];
}

export type SearchResult<T extends SearchEntry> = T & { matches: Set<number> };

/** The letters of a query can be this many times farther apart in the text. */
const MAX_SPREAD = 4;
const SHORTEST_TYPO = 4;
const SHORTEST_DOUBLE_TYPO = 8;

const HIRAGANA = /[ぁ-ゖ]/g;
const HIRAGANA_TO_KATAKANA = 0x60;
const toKatakana = (text: string) =>
  text.replace(HIRAGANA, (letter) =>
    String.fromCharCode(letter.charCodeAt(0) + HIRAGANA_TO_KATAKANA),
  );

/**
 * Each character stays in its position, so that the page can highlight it.
 * The two sets of Japanese letters are equal, because the names of the game are in katakana.
 */
export const normalize = (text: string) =>
  [...text.normalize('NFC')]
    .map((letter) =>
      toKatakana(letter.normalize('NFD').replace(/\p{M}/gu, '')).toLowerCase(),
    )
    .join('');

const range = (from: number, length: number) =>
  Array.from({ length }, (_, i) => from + i);

const wordStarts = (text: string) =>
  [...text.matchAll(/[^\s().-]+/g)].map(({ index }) => index);

/** The number of letters to add, remove, replace or exchange with the next one. */
const distance = (a: string, b: string) => {
  const rows = range(0, a.length + 1).map((i) => [
    i,
    ...range(1, b.length).map((j) => (i ? 0 : j)),
  ]);
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const isEqual = a[i - 1] === b[j - 1];
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + (isEqual ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  return rows[a.length][b.length];
};

/** The letters of the part in the same order, from the start of a word, with other letters between them. */
const findLetters = (text: string, part: string, starts: number[]) => {
  const found = starts.flatMap((start) => {
    if (text[start] !== part[0]) return [];
    const positions = [start];
    for (const letter of part.slice(1)) {
      const next = text.indexOf(letter, positions[positions.length - 1] + 1);
      if (next < 0) return [];
      positions.push(next);
    }
    return [positions];
  });
  const spread = (positions: number[]) =>
    positions[positions.length - 1] - positions[0] + 1;
  return found
    .filter((positions) => spread(positions) <= part.length * MAX_SPREAD)
    .sort((a, b) => spread(a) - spread(b))[0];
};

const findTypo = (text: string, part: string, starts: number[]) => {
  if (part.length < SHORTEST_TYPO) return undefined;
  const limit = part.length < SHORTEST_DOUBLE_TYPO ? 1 : 2;
  return starts
    .flatMap((start) =>
      range(part.length - limit, 2 * limit + 1).map((length) => ({
        errors: distance(part, text.slice(start, start + length)),
        positions: range(start, Math.min(length, text.length - start)),
      })),
    )
    .filter(({ errors }) => errors <= limit)
    .sort((a, b) => a.errors - b.errors)[0]?.positions;
};

const matchPart = (text: string, part: string): Match | null => {
  const starts = wordStarts(text);
  const word = starts.find((start) => text.startsWith(part, start));
  if (word !== undefined)
    return { rank: Rank.wordStart, positions: range(word, part.length) };
  const inside = text.indexOf(part);
  if (inside >= 0)
    return { rank: Rank.inside, positions: range(inside, part.length) };
  const letters = part.length > 1 && findLetters(text, part, starts);
  if (letters) return { rank: Rank.letters, positions: letters };
  const typo = findTypo(text, part, starts);
  return typo ? { rank: Rank.typo, positions: typo } : null;
};

const match = (text: string, query: string): Match | null => {
  if (text.startsWith(query))
    return {
      rank: text === query ? Rank.equal : Rank.start,
      positions: range(0, query.length),
    };
  const parts = query.split(/\s+/).map((part) => matchPart(text, part));
  if (!parts.every((part) => part !== null)) return null;
  return {
    rank: Math.max(...parts.map(({ rank }) => rank)),
    positions: parts.flatMap(({ positions }) => positions),
  };
};

/**
 * Finds the entries that match all the words of the query, without accents or capital letters.
 * The words can have missing letters. Without other results, they can also have small errors.
 */
export const search = <T extends SearchEntry>(
  entries: readonly T[],
  query: string,
): SearchResult<T>[] => {
  const wanted = normalize(query).trim();
  if (!wanted) return [];
  const found = entries
    .flatMap((entry) => {
      const result = match(normalize(entry.text), wanted);
      return result ? [{ entry, ...result }] : [];
    })
    .sort((a, b) => a.rank - b.rank);
  const hasTypo = found[0]?.rank === Rank.typo;
  return found
    .filter(({ rank }) => hasTypo || rank !== Rank.typo)
    .map(({ entry, positions }) => ({
      ...entry,
      matches: new Set(positions),
    }));
};

/** Divides a text into the pieces that match and the other ones. */
export const highlightedPieces = (text: string, matches: Set<number>) => {
  const pieces: { start: number; text: string; isMatch: boolean }[] = [];
  for (const [index, letter] of [...text.normalize('NFC')].entries()) {
    const isMatch = matches.has(index);
    const last = pieces.at(-1);
    if (last?.isMatch === isMatch) last.text += letter;
    else pieces.push({ start: index, text: letter, isMatch });
  }
  return pieces;
};
