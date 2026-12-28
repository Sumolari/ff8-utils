import { assetUrl } from './asset-url';
import type { Position } from './draw-points';
import { versionsOf } from './image-versions';

/** The attributes of an <img> with which the browser selects a version. */
export const imageSources = (name: string, size: Position) => ({
  src: assetUrl(`/pictures/${name}.webp`),
  srcset: versionsOf(name, size)
    .map(({ path, width }) => `${assetUrl(`/pictures/${path}`)} ${width}w`)
    .join(', '),
});
