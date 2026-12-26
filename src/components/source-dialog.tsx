import { useId } from 'preact/hooks';
import { fill } from '@/i18n/format';
import {
  chanceOfNothing,
  type Gift,
  itemOf,
  percentOf,
  periodsOf,
} from '@/logic/items';
import {
  isCardHidden,
  type SourceInfo,
  sourceInfo,
  sourceOpen,
} from '@/state/store';
import { CardPicture } from './card-picture';
import { characterModelUrl } from './character-model';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import { LargeModel } from './enemy-model';
import { StoryPeriods } from './enemy-story';
import { GiverPicture } from './giver-picture';
import { ItemIcon } from './item-icon';
import { CardName, ItemLink } from './item-name';
import { useGiftTexts } from './item-panel';
import { MarkedPicture } from './marked-picture';
import { useMessages } from './messages-context';
import { PlaceLink, ZoneThumbnail } from './place-name';
import styles from './source-dialog.module.css';
import { SmallMap } from './world-map';

/** More information about a source of an item. */
export function SourceDialog() {
  const { itemTexts } = useMessages();
  const textsOf = useGiftTexts();
  const info = sourceInfo.value;
  if (!info) return null;
  const title =
    info.type === 'periods'
      ? itemTexts.actions[info.source]
      : textsOf(info.gift).who;
  const isWide = info.type === 'giver' && info.gift.model;
  return (
    <DialogWindow
      open={sourceOpen}
      title={title}
      class={isWide ? styles.wide : undefined}
    >
      <DialogBody>
        <Content info={info} />
      </DialogBody>
      <DialogActions autofocus />
    </DialogWindow>
  );
}

function Content({ info }: { info: SourceInfo }) {
  if (info.type === 'periods')
    return <StoryPeriods periods={periodsOf(info.item, info.source)} />;
  if (info.type === 'giver') return <Giver {...info} />;
  return <Others {...info} />;
}

interface Props {
  /** The item or the card from which the user opened the dialog. */
  item?: number;
  card?: number;
  gift: Gift;
}

/** The place of a gift, and the character that gives it. */
function Giver({ item, gift }: Props) {
  const { itemTexts } = useMessages();
  const { who } = useGiftTexts()(gift);
  const { model, mark, scene, zone, items } = gift;
  const periods =
    items.find((entry) => entry.item === item)?.periods ?? gift.periods;
  return (
    <div class={styles.columns} data-model={model ? '' : undefined}>
      <div class={styles.column}>
        {scene ? (
          <MarkedPicture scene={scene} zone={zone} mark={mark} name={who} />
        ) : (
          <SmallMap points={[]} zone={zone} />
        )}
        <p class={styles.place}>
          <ZoneThumbnail zone={zone} />
          <PlaceLink zone={zone} />
        </p>
        <div>
          <h3>{itemTexts.whenShort}</h3>
          <StoryPeriods periods={periods} />
        </div>
      </div>
      {model && (
        <div class={styles.model}>
          <LargeModel url={characterModelUrl(model)} name={who} />
        </div>
      )}
    </div>
  );
}

/** All the things that the same source gives, and why. */
function Others({ item, card: current, gift }: Props) {
  const { itemTexts } = useMessages();
  const { how } = useGiftTexts()(gift);
  const id = useId();
  const { cards = [], items, relation } = gift;
  if (!relation) return null;
  const nothing = chanceOfNothing(gift);
  const percentText = (chance?: number) =>
    chance === undefined
      ? []
      : [fill(itemTexts.percent, { percent: percentOf(chance) })];
  return (
    <div class={styles.column}>
      <div class={styles.head}>
        <GiverPicture gift={gift} />
        <p id={id}>
          {how} {itemTexts.othersHints[relation]}
        </p>
      </div>
      <ul class={styles.others} aria-describedby={id}>
        {items.map(({ amount, chance, isOnce, item: other, periods }) => (
          <li key={other} data-current={other === item || undefined}>
            <ItemIcon name={itemOf(other).kind} />
            <div>
              <ItemLink id={other} />
              {other === item && (
                <span class={styles.tag}>{itemTexts.thisItem}</span>
              )}
              <small>
                {[
                  fill(itemTexts.quantity, { amount }),
                  ...percentText(chance),
                  ...(isOnce ? [itemTexts.onlyOnce] : []),
                ].join(' · ')}
              </small>
              {periods && <StoryPeriods periods={periods} />}
            </div>
          </li>
        ))}
        {cards.map(({ amount = 1, card, chance, isOnce }) => (
          <li key={`card-${card}`} data-current={card === current || undefined}>
            <CardPicture id={card} isHidden={isCardHidden(card)} />
            <div>
              <CardName id={card} />
              {card === current && (
                <span class={styles.tag}>{itemTexts.thisCard}</span>
              )}
              <small>
                {[
                  fill(itemTexts.quantity, { amount }),
                  ...percentText(chance),
                  ...(isOnce ? [itemTexts.onlyOnce] : []),
                ].join(' · ')}
              </small>
            </div>
          </li>
        ))}
        {nothing > 0 && (
          <li>
            <span />
            <div>
              {itemTexts.nothing}
              <small>{percentText(nothing)}</small>
            </div>
          </li>
        )}
      </ul>
    </div>
  );
}
