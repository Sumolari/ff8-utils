import type { Signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useId, useState } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { CARD_LEVELS, kindOfLevel, levelOfCard } from '@/logic/cards';
import { normalize } from '@/logic/search';
import { isCardHidden } from '@/state/store';
import { CardFace } from './card-face';
import styles from './card-picker.module.css';
import { useCloseDialog } from './dialog';
import { DialogWindow } from './dialog-window';
import { useCardName } from './item-name';
import { useMessages } from './messages-context';
import pickerStyles from './picker.module.css';
import { PickerField } from './picker-field';

/** The ID of a card, null for a card that is face down, and undefined for no card. */
export type CardChoice = number | null | undefined;

interface SearchProps {
  value: CardChoice;
  canBeFaceDown?: boolean;
  onChoose: (card: CardChoice) => void;
  /** More options of the place of the card, above the list. */
  children?: ComponentChildren;
}
interface Props extends SearchProps {
  open: Pick<Signal<boolean>, 'value'>;
  title: string;
}

/** The list from which the user selects the card of a place. */
export function CardPicker({ open, title, ...search }: Props) {
  return (
    <DialogWindow open={open} title={title} class={pickerStyles.dialog}>
      <CardSearch {...search} />
    </DialogWindow>
  );
}

function CardSearch({ value, canBeFaceDown, onChoose, children }: SearchProps) {
  const { arenaTexts, cardTexts, ui } = useMessages();
  const id = useId();
  const close = useCloseDialog();
  const nameOf = useCardName();
  const [query, setQuery] = useState('');
  const words = normalize(query.trim()).split(/\s+/).filter(Boolean);
  const titleOf = (level: number) => fill(cardTexts.level, { level });
  const isFound = (card: number, level: number) => {
    const kind = cardTexts.groups[kindOfLevel(level)];
    const text = normalize(`${nameOf(card)} ${titleOf(level)} ${kind}`);
    return words.every((word) => text.includes(word));
  };
  // The cards that are still a secret are not in the list, but a picture can show them.
  const groups = CARD_LEVELS.map(([level, cards]) => ({
    level,
    cards: cards
      .map((card) => card.id)
      .filter((card) => card === value || !isCardHidden(card))
      .filter((card) => isFound(card, level)),
  })).filter(({ cards }) => cards.length);
  const withoutFace: CardChoice[] = words.length
    ? []
    : [undefined, ...(canBeFaceDown ? [null] : [])];
  const entries = [...withoutFace, ...groups.flatMap(({ cards }) => cards)];
  const [active, setActive] = useState(() =>
    Math.max(0, entries.indexOf(value)),
  );
  const optionId = (card: CardChoice) => `${id}-${card}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the dialog opens.
  useEffect(
    () =>
      document
        .getElementById(optionId(entries[active]))
        ?.scrollIntoView({ block: 'center' }),
    [],
  );

  const choose = (card: CardChoice) => {
    onChoose(card);
    close();
  };
  const optionOf = (card: CardChoice) => (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the keys are in the search field.
    <div
      key={String(card)}
      id={optionId(card)}
      role="option"
      tabIndex={-1}
      class={pickerStyles.option}
      data-active={entries[active] === card || undefined}
      aria-selected={value === card}
      onPointerMove={() => setActive(entries.indexOf(card))}
      onClick={() => choose(card)}
    >
      <CardSummary card={card} />
    </div>
  );

  return (
    <>
      <PickerField
        label={arenaTexts.search}
        listId={id}
        options={entries.map(optionId)}
        active={active}
        query={query}
        onQuery={setQuery}
        onActive={setActive}
        onChoose={(index) => choose(entries[index])}
      />
      {children}
      <div
        id={id}
        role="listbox"
        aria-label={ui.searchResults}
        class={pickerStyles.list}
        data-scroll="y"
      >
        {withoutFace.map(optionOf)}
        {groups.map(({ level, cards }) => (
          // biome-ignore lint/a11y/useSemanticElements: the group is a part of a list box.
          <div
            key={level}
            role="group"
            aria-labelledby={`${id}-level-${level}`}
          >
            <p id={`${id}-level-${level}`} class={pickerStyles.area}>
              {titleOf(level)}
            </p>
            {cards.map(optionOf)}
          </div>
        ))}
      </div>
      {!entries.length && (
        <p role="status" class={pickerStyles.none}>
          {arenaTexts.noCards}
        </p>
      )}
    </>
  );
}

function CardSummary({ card }: { card: CardChoice }) {
  const { cardTexts, importTexts } = useMessages();
  const nameOf = useCardName();
  if (typeof card !== 'number')
    return (
      <>
        <span
          aria-hidden="true"
          class={`${styles.card} ${card === null ? styles.back : styles.none}`}
        />
        <span class={pickerStyles.name}>
          <span>
            {card === null ? importTexts.faceDown : importTexts.noCard}
          </span>
        </span>
      </>
    );
  return (
    <>
      <span class={styles.card}>
        <CardFace id={card} />
      </span>
      <span class={pickerStyles.name}>
        <span>{nameOf(card)}</span>
        <small>{cardTexts.groups[kindOfLevel(levelOfCard(card))]}</small>
      </span>
    </>
  );
}
