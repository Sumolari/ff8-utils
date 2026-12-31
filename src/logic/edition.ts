import { batch, signal } from '@preact/signals';
import type { Language } from '@/i18n/routes';
import { applyPatch, differences, type Patch } from './patch';

// The discs of each language are not equal. The files of src/data have the values of the Spanish discs, and
// src/data/editions has the differences of the other ones. A change of edition changes the data itself and then
// calculates again the values that depend on it, because the site changes its language without a new document.

/** The differences of the discs of one language. */
export interface Edition {
  language: Language;
  /** The keys are the names of the files in src/data. */
  data: Record<string, Patch>;
  /** The images of public/pictures with a different version for this language. */
  pictures: string[];
  /** The same for the files of public/models. */
  models: string[];
}

export const FIRST_EDITION: Edition = {
  language: 'es',
  data: {},
  pictures: [],
  models: [],
};

/** The calculations that read it repeat after each change of edition. */
export const edition = signal(FIRST_EDITION);
const files = new Map<string, { data: object; undo: Patch }>();
const calculations: (() => void)[] = [];

const changed = (name: string, data: object) => ({
  data,
  undo: applyPatch(data, edition.peek().data[name] ?? {}),
});

/** The data of a file for the current edition. It is always the same object. */
export const ofEdition = <T extends object>(name: string, data: T): T => {
  if (!files.has(name)) files.set(name, changed(name, data));
  return data;
};

/** Does a calculation now, and again after each change of edition. */
export const perEdition = (calculate: () => void) => {
  calculate();
  calculations.push(calculate);
};

export const selectEdition = (next: Edition) => {
  if (next === edition.peek()) return;
  batch(() => {
    edition.value = next;
    for (const [name, { data, undo }] of files) {
      applyPatch(data, undo);
      files.set(name, changed(name, data));
    }
    for (const calculate of calculations) calculate();
  });
};

const folderOf = (kind: 'pictures' | 'models', name: string) => {
  const { language, [kind]: own } = edition.value;
  return own.includes(name) ? `${language}/` : '';
};
/** The folder in public/pictures with the version of the image for the current edition. */
export const pictureFolder = (name: string) => folderOf('pictures', name);
/** The path in public/models of a 3D model. The first part of the name is its folder. */
export const modelPath = (name: string) =>
  `/models/${folderOf('models', name)}${name}.glb`;

/** A result of the build, with the differences of the other editions. */
export interface BuiltResult<T> {
  first: T;
  patches: Partial<Record<Language, Patch>>;
}

/** Does a calculation of the build for each edition. */
export const forEditions = <T extends object>(
  editions: Edition[],
  calculate: () => T,
): BuiltResult<T> => {
  const before = edition.peek();
  selectEdition(FIRST_EDITION);
  const first = calculate();
  const patches: BuiltResult<T>['patches'] = {};
  for (const next of editions) {
    selectEdition(next);
    const patch = differences(first, calculate());
    if (Object.keys(patch).length) patches[next.language] = patch;
  }
  selectEdition(before);
  return { first, patches };
};

/** The result of the build for the current edition. It is always the same object. */
export const builtResult = <T extends object>({
  first,
  patches,
}: BuiltResult<T>): T => {
  let undo: Patch = {};
  perEdition(() => {
    applyPatch(first, undo);
    undo = applyPatch(first, patches[edition.peek().language] ?? {});
  });
  return first;
};
