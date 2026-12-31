// The differences between the discs of the languages. The files of `output` have the data of the Spanish discs.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  applyPatch,
  type Change,
  changeOf,
  type Patch,
} from '../../src/logic/patch.ts';
import type { NameLanguage } from './game-names.mts';

export const OUTPUT = join(import.meta.dirname, 'output');
export const EDITIONS = join(OUTPUT, 'editions');
/** `site.mts` makes the data of one language in each process, because the modules use the data when they start. */
export const LANGUAGE_VARIABLE = 'EDITION_LANGUAGE';
export const FIRST_LANGUAGE = 'es';
const language = process.env[LANGUAGE_VARIABLE] ?? FIRST_LANGUAGE;

/** The texts are in the files of names. A difference in them is not a difference of the game. */
const TEXT_KEYS = new Set(['name', 'names', 'texts']);

const withoutTexts = (patch: Patch): Patch =>
  Object.fromEntries(
    Object.entries(patch).flatMap(([key, change]): [string, Change][] => {
      const own = TEXT_KEYS.has(key) ? undefined : dataChange(change);
      return own === undefined ? [] : [[key, own]];
    }),
  );
/** Nothing, if only the texts are different. */
function dataChange(change: Change | undefined): Change | undefined {
  if (!change || Array.isArray(change)) return change;
  const own = withoutTexts(change);
  return Object.keys(own).length ? own : undefined;
}
export const dataDifferences = (from: object, to: object) =>
  dataChange(changeOf(from, to));

const patchFile = join(EDITIONS, `${language}.json`);
const patches: Record<string, Change> =
  language === FIRST_LANGUAGE
    ? {}
    : JSON.parse(readFileSync(patchFile, 'utf8'));
const used = new Set<string>();

/** The data of a file of `output`, for the language of the process. */
export function ofEdition<T extends object>(name: string, data: T): T {
  const change = patches[name];
  if (Array.isArray(change)) return change[0] as T;
  if (change && !used.has(name)) applyPatch(data, change);
  used.add(name);
  return data;
}

/** The list of the own files of a language. Git has the list, but not the pictures. */
export const OWN_FILES = 'files.json';

/** The pictures and the 3D models of `output` that are different in a language, for example `pictures/cards.png`. */
export const ownFilesOf = (other: NameLanguage): string[] =>
  other === FIRST_LANGUAGE
    ? []
    : JSON.parse(readFileSync(join(EDITIONS, other, OWN_FILES), 'utf8'));
