import { fill } from '@/i18n/format';
import { playerOf } from '@/logic/card-players';
import { drawPoint } from '@/logic/draw-points';
import type { Mention, MentionKind } from '@/logic/mentions';
import { type Shop, shopOf } from '@/logic/shops';
import { zoneOf } from '@/logic/zones';
import {
  isCardHidden,
  isEnemyHidden,
  isGfHidden,
  isItemHidden,
  isPlayerHidden,
  isShopHidden,
  isZoneHidden,
} from '@/state/store';
import { useCardName, useItemName } from './item-name';
import { useShopTexts } from './item-panel';
import { useMessages } from './messages-context';
import { usePlaceNames } from './place-name';
import { usePlayerTexts } from './player-name';

export const isMentionHidden = ({ kind, id }: Mention) => {
  switch (kind) {
    case 'enemy':
      return isEnemyHidden(id);
    case 'gf':
      return isGfHidden(id);
    case 'item':
      return isItemHidden(id);
    case 'shop':
      return isShopHidden(shopOf(id));
    case 'card':
      return isCardHidden(id);
    case 'player':
      return isPlayerHidden(playerOf(id));
    case 'zone':
      return isZoneHidden(id);
    default:
      return false;
  }
};

/** Returns a function that gives the name of each type of entry. */
export const useKindName = () => {
  const {
    cardTexts,
    gfTexts,
    itemTexts,
    mentionTexts,
    shopTexts,
    ui,
    zoneTexts,
  } = useMessages();
  const names: Record<MentionKind, string> = {
    spell: ui.spell,
    enemy: ui.enemy,
    gf: gfTexts.gf,
    ability: gfTexts.ability,
    item: itemTexts.item,
    shop: shopTexts.shop,
    card: cardTexts.card,
    player: mentionTexts.player,
    zone: zoneTexts.zone,
    point: zoneTexts.point,
  };
  return (kind: MentionKind) => names[kind];
};

/** Returns a function that gives the name of an entry. */
export const useMentionName = () => {
  const { abilities, areas, enemies, guardianForces, shopTexts, spells } =
    useMessages();
  const cardName = useCardName();
  const itemName = useItemName();
  const { shortNameOf } = usePlaceNames();
  const { nameOf: playerName } = usePlayerTexts();
  const textsOf = useShopTexts();
  const titleOf = (shop: Shop) =>
    fill(shopTexts.title, {
      name: textsOf(shop).name,
      area: areas[zoneOf(shop.zone).area],
    });
  return ({ kind, id }: Mention) => {
    switch (kind) {
      case 'spell':
        return spells[id];
      case 'enemy':
        return enemies[id];
      case 'gf':
        return guardianForces[id];
      case 'ability':
        return abilities[id];
      case 'item':
        return itemName(id);
      case 'shop':
        return titleOf(shopOf(id));
      case 'card':
        return cardName(id);
      case 'player':
        return playerName(playerOf(id));
      case 'zone':
        return shortNameOf(id);
      case 'point':
        return spells[drawPoint(id).spell];
    }
  };
};
