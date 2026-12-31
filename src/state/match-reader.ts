import { assetUrl } from '@/logic/asset-url';
import { pictureFolder } from '@/logic/edition';
import type { Corners, Picture, ReadingProgress } from '@/logic/match-picture';
import type {
  PictureMessage,
  PictureReply,
  PictureRequest,
} from '@/logic/match-picture.worker';
import { BACK_SIZE } from '@/logic/match-symbols';

/** A larger picture does not help, and it makes the reading slow. */
const LARGEST_SIDE = 1600;

const load = async (address: string) => {
  const image = new Image();
  image.src = address;
  await image.decode();
  return image;
};

const pixelsOf = (
  image: HTMLImageElement,
  width = image.naturalWidth,
  height = image.naturalHeight,
): Picture => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('no canvas');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  return {
    width,
    height,
    data: context.getImageData(0, 0, width, height).data,
  };
};

export const loadPicture = async (address: string) => {
  const image = await load(address);
  const { naturalWidth: width, naturalHeight: height } = image;
  const scale = Math.min(1, LARGEST_SIDE / Math.max(width, height));
  return pixelsOf(image, Math.round(width * scale), Math.round(height * scale));
};

/** Reads the match in a worker, so the page stays quick. Null: there are no cards in the picture. */
export const readPicture = async (
  picture: Picture,
  board: Corners | undefined,
  onProgress: (progress: ReadingProgress) => void,
) => {
  const [symbols, back, cards] = await Promise.all([
    load(assetUrl('/pictures/card-symbols.webp')).then((image) =>
      pixelsOf(image),
    ),
    load(assetUrl('/pictures/card-back.webp')).then((image) =>
      pixelsOf(image, BACK_SIZE, BACK_SIZE),
    ),
    load(assetUrl(`/pictures/${pictureFolder('cards')}cards.webp`)).then(
      (image) => pixelsOf(image),
    ),
  ]);
  const worker = new Worker(
    new URL('../logic/match-picture.worker.ts', import.meta.url),
    { type: 'module' },
  );
  try {
    return await new Promise<PictureReply | null>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<PictureMessage>) => {
        if ('reply' in data) resolve(data.reply);
        else onProgress(data.progress);
      };
      worker.onerror = reject;
      worker.postMessage({
        picture,
        pictures: { symbols, back, cards },
        board,
      } satisfies PictureRequest);
    });
  } finally {
    worker.terminate();
  }
};
