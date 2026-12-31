/**
 * The differences between two values in JSON. A list with one entry is a new value, and 0 removes a key.
 * An object has the differences of each key.
 */
export type Change = Patch | [value: unknown] | 0;
export interface Patch {
  [key: string]: Change;
}

type Data = Record<string, unknown>;

const isData = (value: unknown): value is Data =>
  typeof value === 'object' && value !== null;

/** Lists with different lengths have nothing in common. */
const areAlike = (a: Data, b: Data) =>
  Array.isArray(a) === Array.isArray(b) &&
  (!Array.isArray(a) || a.length === (b as unknown as unknown[]).length);

/** Nothing, if the values are equal. */
export const changeOf = (from: unknown, to: unknown): Change | undefined => {
  if (Object.is(from, to)) return undefined;
  if (!isData(from) || !isData(to) || !areAlike(from, to))
    return [to] as [unknown];
  const patch = differences(from, to);
  return Object.keys(patch).length ? patch : undefined;
};

/** The patch that changes the first object into the second one. */
export function differences(from: object, to: object): Patch {
  const [before, after] = [from as Data, to as Data];
  if (!areAlike(before, after))
    throw new Error('A patch cannot change the length of a complete list.');
  const patch: Patch = {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const change = !(key in after)
      ? 0
      : key in before
        ? changeOf(before[key], after[key])
        : ([after[key]] as [unknown]);
    if (change !== undefined) patch[key] = change;
  }
  return patch;
}

/** Changes the object itself, so that all its users see the new values. Returns the patch that restores it. */
export function applyPatch(target: object, patch: Patch): Patch {
  const data = target as Data;
  const undo: Patch = {};
  for (const [key, change] of Object.entries(patch)) {
    if (change !== 0 && !Array.isArray(change)) {
      undo[key] = applyPatch(data[key] as object, change);
      continue;
    }
    undo[key] = key in data ? [data[key]] : 0;
    if (change === 0) delete data[key];
    else data[key] = change[0];
  }
  return undo;
}
