import type { Page } from '@/i18n/routes';
import type { SpellName } from '@/models/spell';
import type { EnemyName } from './enemies';
import type { GfName } from './guardian-forces';

/** An entry of a list that a different page names. */
export type Mention =
  | { kind: 'spell'; id: SpellName }
  | { kind: 'enemy'; id: EnemyName }
  | { kind: 'gf'; id: GfName }
  | { kind: 'zone'; id: number; scene?: string }
  | { kind: 'shop'; id: number; weapon?: number }
  | { kind: 'ability' | 'item' | 'card' | 'player' | 'point'; id: number };
export type MentionKind = Mention['kind'];

export const LIST_OF_KIND = {
  spell: 'spellList',
  enemy: 'enemyList',
  gf: 'gfList',
  ability: 'abilityList',
  item: 'itemList',
  shop: 'shopList',
  card: 'cardList',
  player: 'playerList',
  zone: 'zoneList',
  point: 'pointList',
} as const satisfies Record<MentionKind, Page>;

export const isSameMention = (a: Mention, b: Mention) =>
  a.kind === b.kind && a.id === b.id;
