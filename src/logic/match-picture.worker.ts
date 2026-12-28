import {
  alignScreen,
  boardOf,
  type Corners,
  type FoundMatch,
  findScreen,
  type Picture,
  type ReadingProgress,
  readMatch,
  screenOf,
} from './match-picture';
import { type SymbolPictures, symbolsFrom } from './match-symbols';

export interface PictureRequest {
  picture: Picture;
  pictures: SymbolPictures;
  /** The corners of the board, if the user gives them. */
  board?: Corners;
}
export interface PictureReply {
  match: FoundMatch;
  board: Corners;
}
/** The worker sends its progress, and then the reply. */
export type PictureMessage =
  { progress: ReadingProgress } | { reply: PictureReply | null };

const send = (message: PictureMessage) => postMessage(message);
const onProgress = (progress: ReadingProgress) => send({ progress });

const read = ({
  picture,
  pictures,
  board,
}: PictureRequest): PictureReply | null => {
  const symbols = symbolsFrom(pictures);
  const screen = board
    ? alignScreen(picture, screenOf(board), symbols, onProgress)
    : findScreen(picture, symbols, onProgress);
  if (!screen) return null;
  return {
    match: readMatch(picture, screen, symbols, onProgress),
    board: boardOf(screen),
  };
};

addEventListener('message', ({ data }: MessageEvent<PictureRequest>) =>
  send({ reply: read(data) }),
);
