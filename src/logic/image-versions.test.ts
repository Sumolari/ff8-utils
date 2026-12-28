import { expect, it } from 'vitest';
import { avifSources, imageSources } from './image-sources';
import { versionsOf } from './image-versions';

it('an image has smaller versions, but none that is almost as large', () => {
  expect(versionsOf('bg', [384, 224])).toEqual([
    { path: '72/bg.webp', width: 123, height: 72 },
    { path: '144/bg.webp', width: 247, height: 144 },
    { path: 'bg.webp', width: 384, height: 224 },
  ]);
});

it('the browser gets the width of each version', () => {
  expect(imageSources('bg', [384, 224])).toEqual({
    src: '/pictures/bg.webp',
    srcset:
      '/pictures/72/bg.webp 123w, /pictures/144/bg.webp 247w, /pictures/bg.webp 384w',
  });
});

it('only some images have AVIF versions', () => {
  expect(avifSources('bg', [384, 224])).toBeUndefined();
  expect(avifSources('world-map', [128, 96])).toBe(
    '/pictures/72/world-map.avif 96w, /pictures/world-map.avif 128w',
  );
});
