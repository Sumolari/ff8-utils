import { describe, expect, it } from 'vitest';
import { setRemoving } from './Set';

describe('setRemoving', () => {
  it('returns a set without the element', () => {
    expect(setRemoving(new Set(['a', 'b']), 'a')).toEqual(new Set(['b']));
  });

  it('does not change the original set', () => {
    const original = new Set(['a', 'b']);
    setRemoving(original, 'a');
    expect(original).toEqual(new Set(['a', 'b']));
  });

  it('returns an equal copy when the element is absent', () => {
    const original = new Set(['a']);
    const result = setRemoving(original, 'z');
    expect(result).toEqual(original);
    expect(result).not.toBe(original);
  });
});
