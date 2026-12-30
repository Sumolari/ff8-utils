import type { ComponentChildren, RefObject } from 'preact';
import styles from './card-album.module.css';
import { CardFace } from './card-face';
import { useCardName } from './item-name';
import { useMessages } from './messages-context';
import { HiddenName } from './secret';

/** Long words need a smaller text to fit below the card. */
const lookOf = (name: string) => {
  const longest = Math.max(...name.split(' ').map(({ length }) => length));
  if (longest > 11) return 'smallest';
  return longest > 9 ? 'small' : undefined;
};

interface TileProps {
  id: number;
  isHidden: boolean;
}

/** A card with its name below. */
export function CardTile({ id, isHidden }: TileProps) {
  const { itemTexts } = useMessages();
  const name = useCardName()(id);
  return (
    <>
      <CardFace id={id} isHidden={isHidden} />
      <span class={styles.name} data-size={isHidden ? undefined : lookOf(name)}>
        <span>
          {isHidden ? <HiddenName label={itemTexts.hidden.card} /> : name}
        </span>
      </span>
    </>
  );
}

interface GroupProps {
  title: string;
  note?: string;
  /** The element that a link to the group shows. */
  id?: string;
  children: ComponentChildren;
}

export function AlbumGroup({ title, note, id, children }: GroupProps) {
  return (
    <section id={id} class={styles.group}>
      <h2>
        {title} {note && <small>{note}</small>}
      </h2>
      <ul>{children}</ul>
    </section>
  );
}

interface AlbumProps {
  children: ComponentChildren;
  albumRef?: RefObject<HTMLDivElement | null>;
}

export function Album({ albumRef, children }: AlbumProps) {
  return (
    <div ref={albumRef} class={styles.album}>
      {children}
    </div>
  );
}
