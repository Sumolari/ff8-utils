import type { Position } from '@/logic/draw-points';
import { SCENES } from '@/logic/scenes';
import styles from './marked-picture.module.css';
import { usePlaceNames } from './place-name';
import { SMALLEST_RATIO } from './place-picture';
import { at, StageImage, Still } from './stage';

interface Props {
  scene: string;
  zone: number;
  mark?: Position;
  name: string;
}

/** A picture of a place, with a mark and its name. */
export function MarkedPicture({ scene, zone, mark, name }: Props) {
  const { nameOf } = usePlaceNames();
  const { size } = SCENES[scene];
  const width = Math.max(size[0], size[1] * SMALLEST_RATIO);
  return (
    <div class={styles.frame}>
      <Still image={size} part={[width, size[1]]}>
        <StageImage name={scene} size={size} label={nameOf(zone)} />
        {mark && (
          <span
            class={styles.mark}
            style={at(mark)}
            data-left={mark[0] > size[0] / 2 || undefined}
          >
            <span>{name}</span>
          </span>
        )}
      </Still>
    </div>
  );
}
