import { useEffect, useRef, useState } from 'preact/hooks';
import type { Corners, Picture, ReadingProgress } from '@/logic/match-picture';
import { loadPicture, readPicture } from '@/state/match-reader';
import { importOpen } from '@/state/solver';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import styles from './match-import.module.css';
import { MatchReview, type Review, reviewOf } from './match-review';
import { useMessages } from './messages-context';
import { PictureCorners } from './picture-corners';

export function ImportButton() {
  const { importTexts } = useMessages();
  return (
    <button
      type="button"
      class={`button button-icon ${styles.open}`}
      aria-haspopup="dialog"
      onClick={() => {
        importOpen.value = true;
      }}
    >
      {importTexts.button}
    </button>
  );
}

/** Reads a match from a photo or a screenshot of the game. */
export function ImportDialog() {
  const { importTexts } = useMessages();
  return (
    <DialogWindow
      open={importOpen}
      title={importTexts.title}
      class={styles.dialog}
    >
      <MatchImport />
    </DialogWindow>
  );
}

const DEFAULT_BOARD: Corners = [
  [0.25, 0.1],
  [0.75, 0.1],
  [0.75, 0.9],
  [0.25, 0.9],
];
const scaled = (corners: Corners, width: number, height: number) =>
  corners.map(([x, y]) => [x * width, y * height]) as Corners;

interface Source {
  address: string;
  picture: Picture;
}
type Step = 'choose' | 'badFile' | 'reading' | 'notFound' | 'adjust' | 'review';

function MatchImport() {
  const { importTexts } = useMessages();
  const [step, setStep] = useState<Step>('choose');
  const [source, setSource] = useState<Source | null>(null);
  /** From 0 to 1, in the width and the height of the picture. */
  const [board, setBoard] = useState(DEFAULT_BOARD);
  const [review, setReview] = useState<Review | null>(null);
  /** Undefined: the work did not start yet. */
  const [progress, setProgress] = useState<ReadingProgress>();
  const request = useRef(0);

  const read = async ({ picture }: Source, corners?: Corners) => {
    const own = ++request.current;
    setStep('reading');
    setProgress(undefined);
    const { width, height } = picture;
    const reply = await readPicture(
      picture,
      corners && scaled(corners, width, height),
      (next) => own === request.current && setProgress(next),
    ).catch(() => null);
    if (own !== request.current) return;
    if (!reply) {
      setStep('notFound');
      return;
    }
    setBoard(scaled(reply.board, 1 / width, 1 / height));
    setReview(reviewOf(reply.match));
    setStep('review');
  };
  const open = async (file: File) => {
    const own = ++request.current;
    setStep('reading');
    setProgress(undefined);
    setBoard(DEFAULT_BOARD);
    const address = URL.createObjectURL(file);
    try {
      const picture = await loadPicture(address);
      if (own !== request.current) return URL.revokeObjectURL(address);
      const next = { address, picture };
      setSource(next);
      read(next);
    } catch {
      URL.revokeObjectURL(address);
      if (own !== request.current) return;
      setSource(null);
      setStep('badFile');
    }
  };

  const address = source?.address;
  useEffect(
    () => () => {
      if (address) URL.revokeObjectURL(address);
    },
    [address],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: `open` uses only the state setters.
  useEffect(() => {
    const onPaste = ({ clipboardData }: ClipboardEvent) => {
      const file = [...(clipboardData?.files ?? [])].find(({ type }) =>
        type.startsWith('image/'),
      );
      if (file) open(file);
    };
    document.addEventListener('paste', onPaste);
    return () => {
      request.current++;
      document.removeEventListener('paste', onPaste);
    };
  }, []);

  const message = () => {
    if (step === 'choose' || step === 'review') return importTexts.intro;
    if (step === 'adjust') return importTexts.adjustHint;
    if (step === 'reading')
      return importTexts.stages[progress?.stage ?? 'opening'];
    return importTexts[step];
  };
  const isAdjusting = step === 'adjust' || step === 'notFound';
  if (step === 'review' && review && address)
    return (
      <MatchReview
        address={address}
        board={board}
        review={review}
        onChange={setReview}
        onAdjust={() => setStep('adjust')}
      />
    );
  return (
    <>
      <DialogBody class={styles.body}>
        <p role="status">{message()}</p>
        {step === 'reading' && (
          <div class={styles.progress}>
            <progress aria-label={importTexts.reading} value={progress?.done} />
          </div>
        )}
        {source && step !== 'badFile' && (
          <PictureCorners
            address={source.address}
            board={isAdjusting ? board : undefined}
            onChange={isAdjusting ? setBoard : undefined}
          />
        )}
        {step !== 'reading' && (
          <div class={styles.sources}>
            {isAdjusting && source && (
              <button
                type="button"
                class="button button-main"
                onClick={() => read(source, board)}
              >
                {importTexts.read}
              </button>
            )}
            <FileButton
              text={importTexts.camera}
              isCamera
              isMain={!isAdjusting}
              onFile={open}
            />
            <FileButton
              text={importTexts.choose}
              isMain={!isAdjusting}
              onFile={open}
            />
          </div>
        )}
        {(step === 'choose' || step === 'badFile') && (
          <p class={styles.paste}>{importTexts.paste}</p>
        )}
      </DialogBody>
      <DialogActions />
    </>
  );
}

interface FileProps {
  text: string;
  /** Opens the camera of a phone. A computer has no camera for this, so it does not show the button. */
  isCamera?: boolean;
  isMain: boolean;
  onFile: (file: File) => void;
}

function FileButton({ text, isCamera, isMain, onFile }: FileProps) {
  return (
    <label
      class={`button ${isMain ? 'button-main' : ''} ${styles.file}`}
      data-camera={isCamera}
    >
      <input
        type="file"
        class="visually-hidden"
        accept="image/*"
        capture={isCamera ? 'environment' : undefined}
        onChange={({ currentTarget }) => {
          const [file] = currentTarget.files ?? [];
          // The user can select the same file again.
          currentTarget.value = '';
          if (file) onFile(file);
        }}
      />
      {text}
    </label>
  );
}
