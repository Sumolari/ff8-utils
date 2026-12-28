import { cardOf, kindOfLevel, levelOfCard } from '@/logic/cards';
import { ElementalStat } from '@/models/stat';
import styles from './card-face.module.css';
import { EffectIcon } from './effect-icons';
import { ElementOutline } from './element-outline';

const COLUMNS = 11;
const HIGHEST_VALUE = 10;
const FRAMES = ['monster', 'boss', 'guardianForce', 'character'];

/** The highest number of a side is a letter, as in the game. */
export const sideText = (value: number) =>
  value === HIGHEST_VALUE ? 'A' : String(value);

interface Props {
  id: number;
  isHidden?: boolean;
  /** Only the picture and its frame, because the numbers are not legible on a small card. */
  isSmall?: boolean;
}

/** A card as in the game. It is only decoration: the text near it has its data. It takes the width of its container. */
export function CardFace({ id, isHidden, isSmall }: Props) {
  if (isHidden) return <span aria-hidden="true" class={styles.back} />;
  const { element, values } = cardOf(id);
  const level = levelOfCard(id);
  return (
    <span
      aria-hidden="true"
      class={styles.face}
      data-level={level}
      style={{
        '--column': id % COLUMNS,
        '--frame': FRAMES.indexOf(kindOfLevel(level)),
      }}
    >
      {!isSmall && <CardValues values={values} class={styles.values} />}
      {element && !isSmall && (
        <span class={styles.element}>
          <ElementOutline element={element} />
          <EffectIcon effect={element} stat={ElementalStat.atk} />
        </span>
      )}
    </span>
  );
}

interface ValuesProps {
  values: number[];
  class?: string;
}

/** The numbers of the four sides, each one at its side. */
export function CardValues({ values, class: look = '' }: ValuesProps) {
  const [top, left, right, bottom] = values.map(sideText);
  return (
    <span class={`${styles.cross} ${look}`}>
      <b>{top}</b>
      <b>{left}</b>
      <b>{right}</b>
      <b>{bottom}</b>
    </span>
  );
}
