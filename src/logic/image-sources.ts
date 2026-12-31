import { assetUrl } from './asset-url';
import type { Position } from './draw-points';
import { pictureFolder } from './edition';
import { avifOf, hasAvif, versionsOf } from './image-versions';

const srcsetOf = (folder: string, versions: ReturnType<typeof versionsOf>) =>
  versions
    .map(
      ({ path, width }) =>
        `${assetUrl(`/pictures/${folder}${path}`)} ${width}w`,
    )
    .join(', ');

/** The attributes of an <img> with which the browser selects a version. */
export const imageSources = (name: string, size: Position) => {
  const folder = pictureFolder(name);
  return {
    src: assetUrl(`/pictures/${folder}${name}.webp`),
    srcset: srcsetOf(folder, versionsOf(name, size)),
  };
};

/** The `srcset` of the AVIF versions, for a <source>. */
export const avifSources = (name: string, size: Position) =>
  hasAvif(name)
    ? srcsetOf(
        pictureFolder(name),
        versionsOf(name, size).map((version) => ({
          ...version,
          path: avifOf(version.path),
        })),
      )
    : undefined;
