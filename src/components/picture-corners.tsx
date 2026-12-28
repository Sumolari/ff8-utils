import { useRef } from 'preact/hooks';
import { type Corners, type Point, projectionOf } from '@/logic/match-picture';
import { useMessages } from './messages-context';
import styles from './picture-corners.module.css';

const SQUARE: Corners = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
const PARTS = [0, 1 / 3, 2 / 3, 1];
const STEP = 0.004;
const MOVES: Record<string, Point> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};
const inPicture = (value: number) => Math.max(0, Math.min(1, value));

interface Props {
  address: string;
  /** From 0 to 1, in the width and the height of the picture. */
  board?: Corners;
  /** Without it, the user cannot move the corners. */
  onChange?: (board: Corners) => void;
}

/** The picture with the lines of the board above it. */
export function PictureCorners({ address, board, onChange }: Props) {
  const { importTexts } = useMessages();
  const area = useRef<HTMLDivElement>(null);
  const at = board && projectionOf(SQUARE, board);
  const lines = !at
    ? []
    : PARTS.flatMap((part) => [
        [at(part, 0), at(part, 1)],
        [at(0, part), at(1, part)],
      ]);
  const move = (corner: number, [x, y]: Point) =>
    board &&
    onChange?.(
      board.map((point, index) =>
        index === corner ? [inPicture(x), inPicture(y)] : point,
      ) as Corners,
    );
  return (
    <div ref={area} class={styles.picture}>
      <img src={address} alt={importTexts.picture} draggable={false} />
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
        {lines.map(([[x1, y1], [x2, y2]], index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the lines have always the same order.
          <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} />
        ))}
      </svg>
      {onChange &&
        board?.map(([x, y], corner) => (
          <button
            key={importTexts.corners[corner]}
            type="button"
            aria-label={importTexts.corners[corner]}
            style={{ left: `${100 * x}%`, top: `${100 * y}%` }}
            onPointerDown={({ currentTarget, pointerId }) =>
              currentTarget.setPointerCapture(pointerId)
            }
            onPointerMove={({ clientX, clientY, currentTarget, pointerId }) => {
              if (!currentTarget.hasPointerCapture(pointerId)) return;
              const box = area.current?.getBoundingClientRect();
              if (box)
                move(corner, [
                  (clientX - box.left) / box.width,
                  (clientY - box.top) / box.height,
                ]);
            }}
            onKeyDown={(event) => {
              const step = MOVES[event.key];
              if (!step) return;
              event.preventDefault();
              move(corner, [x + step[0], y + step[1]]);
            }}
          />
        ))}
    </div>
  );
}
