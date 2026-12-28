import { assetUrl } from './asset-url';
import type { Position } from './draw-points';
import { avifOf, hasAvif, versionsOf } from './image-versions';

const srcsetOf = (versions: ReturnType<typeof versionsOf>) =>
  versions
    .map(({ path, width }) => `${assetUrl(`/pictures/${path}`)} ${width}w`)
    .join(', ');

/** The attributes of an <img> with which the browser selects a version. */
export const imageSources = (name: string, size: Position) => ({
  src: assetUrl(`/pictures/${name}.webp`),
  srcset: srcsetOf(versionsOf(name, size)),
});

/** The `srcset` of the AVIF versions, for a <source>. */
export const avifSources = (name: string, size: Position) =>
  hasAvif(name)
    ? srcsetOf(
        versionsOf(name, size).map((version) => ({
          ...version,
          path: avifOf(version.path),
        })),
      )
    : undefined;
