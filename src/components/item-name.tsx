import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { itemOf, type RefinedThing } from '@/logic/items';
import { isCardHidden, isItemHidden, revealSecret } from '@/state/store';
import { CardPicture } from './card-picture';
import detailStyles from './detail-panel.module.css';
import { ItemIcon } from './item-icon';
import styles from './item-name.module.css';
import { usePage } from './messages-context';
import { Secret } from './secret';

/** Returns a function that gives the name of an item. */
export const useItemName = () => {
  const { items } = usePage().messages;
  return (id: number) => (items as Record<string, string>)[id];
};

/** A link to the details of an item. A hidden name is a button that shows it. */
export function ItemLink({ id }: { id: number }) {
  const { language, messages } = usePage();
  const nameOf = useItemName();
  return (
    <Secret
      isHidden={isItemHidden(id)}
      label={messages.itemTexts.hidden.item}
      onReveal={() => revealSecret('item', id)}
    >
      <a
        class={`${detailStyles.link} ${styles.link}`}
        href={`${PATHS[language].itemList}#item-${id}`}
      >
        {nameOf(id)}
      </a>
    </Secret>
  );
}

/** Returns a function that gives the name of a card. */
export const useCardName = () => {
  const { cards } = usePage().messages;
  return (id: number) => (cards as Record<string, string>)[id];
};

/** A link to the details of a card. A hidden name is a button that shows it. */
export function CardName({ id }: { id: number }) {
  const { language, messages } = usePage();
  const { itemTexts } = messages;
  const nameOf = useCardName();
  return (
    <Secret
      isHidden={isCardHidden(id)}
      label={itemTexts.hidden.card}
      onReveal={() => revealSecret('card', id)}
    >
      <a
        class={`${detailStyles.link} ${styles.link}`}
        href={`${PATHS[language].cardList}#card-${id}`}
      >
        {fill(itemTexts.card, { name: nameOf(id) })}
      </a>
    </Secret>
  );
}

interface ThingProps {
  thing: RefinedThing;
}

/** A quantity of an item, of a spell or of a card, with its picture. */
export function Thing({ thing }: ThingProps) {
  const { language, messages } = usePage();
  const { itemTexts, spells } = messages;
  return (
    <span class={styles.thing}>
      {thing.type === 'card' && (
        <CardPicture id={thing.id} isHidden={isCardHidden(thing.id)} />
      )}
      {thing.type === 'item' && <ItemIcon name={itemOf(thing.id).kind} />}
      {thing.type === 'spell' && <ItemIcon name="spell" />}
      <span>
        <span class={styles.amount}>
          {fill(itemTexts.quantity, { amount: thing.amount })}
        </span>
        {thing.type === 'card' && <CardName id={thing.id} />}
        {thing.type === 'item' && <ItemLink id={thing.id} />}
        {thing.type === 'spell' && (
          <a
            class={`${detailStyles.link} ${styles.link}`}
            href={`${PATHS[language].spellList}#${thing.id}`}
          >
            {spells[thing.id]}
          </a>
        )}
      </span>
    </span>
  );
}
