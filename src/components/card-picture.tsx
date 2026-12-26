import { CardFace } from './card-face';
import styles from './card-picture.module.css';

interface Props {
  id: number;
  isHidden?: boolean;
}

/** A small card. It is only decoration: the name is next to it. */
export function CardPicture({ id, isHidden }: Props) {
  return (
    <span class={styles.card}>
      <CardFace id={id} isHidden={isHidden} isSmall />
    </span>
  );
}
