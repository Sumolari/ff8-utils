/** The heights of the smaller versions. tools/datamine/pictures.mts makes them. */
const HEIGHTS = [72, 144, 288, 576, 864, 1152];
/** A version that is almost as large as the image is not useful. */
const LARGEST_PART = 0.8;

/** The size of each version of an image in public/pictures, the smallest first. */
export const versionsOf = (
  name: string,
  [width, height]: readonly [number, number],
) => [
  ...HEIGHTS.filter((small) => small <= height * LARGEST_PART).map((small) => ({
    path: `${small}/${name}.webp`,
    width: Math.round((width * small) / height),
    height: small,
  })),
  { path: `${name}.webp`, width, height },
];

/** The images that also have all their versions in AVIF, which is smaller. Old browsers use the WebP ones. */
const AVIF_IMAGES = new Set(['world-map']);
export const hasAvif = (name: string) => AVIF_IMAGES.has(name);
export const avifOf = (path: string) => path.replace(/\.webp$/, '.avif');
