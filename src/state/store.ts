import { batch, computed, signal } from '@preact/signals';
import {
  type AbilityFilter,
  type GfFilter,
  isAbilityAt,
  isGfAt,
} from '@/logic/availability';
import {
  type CardPlayer,
  type PlayerFilter,
  playerOf,
} from '@/logic/card-players';
import type { CardView } from '@/logic/cards';
import {
  hasDrawPoint,
  type PointFilter,
  type Position,
} from '@/logic/draw-points';
import { edition } from '@/logic/edition';
import {
  ALL_ENEMIES,
  drawsAt,
  ENEMIES,
  type EnemyColumn,
  type EnemyName,
  firstStory,
  isAvailable,
  isPresent,
  levelsOf,
  type Situation,
} from '@/logic/enemies';
import { type GfName, GUARDIAN_FORCES } from '@/logic/guardian-forces';
import {
  type Gift,
  type ItemColumn,
  type ItemFilter,
  isCardLater,
  isItemLater,
  type Refinement,
  type StorySource,
} from '@/logic/items';
import {
  type Junctions,
  place,
  release,
  slotOfSpell,
  type Target,
} from '@/logic/junctions';
import { averageLevel } from '@/logic/levels';
import type { Mention } from '@/logic/mentions';
import { type Shop, type ShopFilter, shopOf } from '@/logic/shops';
import {
  type BuilderTab,
  groupOfStat,
  type Slot,
  type StatGroup,
  slotsOfStat,
  statOfSlot,
  tabOfSlot,
} from '@/logic/slots';
import {
  cardsForSpell,
  isUsefulCard,
  refinableAt,
  refinedIntoSpell,
  SPELL_SOURCES,
  type SpellSource,
  thingsAt,
} from '@/logic/spell-sources';
import { ALL_SPELLS, bestSpells } from '@/logic/spells';
import {
  ALL_POINTS,
  type Character,
  isCharacterLater,
  isDiscStart,
  LAST_POINT,
  PARTY_SIZE,
  type Period,
  partiesAt,
  stateAt,
} from '@/logic/story';
import {
  type Area,
  isAreaLater,
  stateOfZone,
  type ZoneFilter,
  zoneOf,
} from '@/logic/zones';
import type { SpellName } from '@/models/spell';
import { ALL_STATS, BaseStat, type Stat } from '@/models/stat';
import { createDetail, createSort } from './detail';

export type Layout = 'computer' | 'tablet' | 'phone';
interface Hover {
  spell: SpellName;
  stat?: Stat;
  target?: Target;
}

export const DEFAULT_HIDDEN: readonly SpellName[] = ['apocalypse'];

// The static pages contain these first values: a change here changes the pages too.
export const layout = signal<Layout>('computer');
/** The page does not know its layout yet, so it contains the parts of all of them, and the styles select one. */
export const isStatic = signal(true);
export const junctions = signal<Junctions>({});
export const hiddenSpells = signal<ReadonlySet<SpellName>>(
  new Set(DEFAULT_HIDDEN),
);

/** Without spoilers, the site hides the names of the events. */
export const showSpoilers = signal(true);
/** A spell that the player can get only from other sources counts as not available. */
export const countedSources = signal<ReadonlySet<SpellSource>>(
  new Set(SPELL_SOURCES),
);
/** The refinement abilities that do not make a spell available. */
export const skippedAbilities = signal<ReadonlySet<number>>(new Set());
export const storyPoint = signal(LAST_POINT);
/** The event that selects one of the parties of the story point. Null is the first one. */
export const partyEvent = signal<number | null>(null);
export const partyLevels = signal<Partial<Record<Character, number>>>({});
/** The members in the battle, in the order in which the user selected them. */
export const fighters = signal<readonly Character[]>([]);

export const selectedSlot = signal<Slot | null>(null);
export const hover = signal<Hover | null>(null);
/** The spell that the user moves, and the slot that it comes from. */
export const held = signal<SpellName | null>(null);
export const heldFrom = signal<Slot | null>(null);
export const dragging = signal(false);
export const dropTarget = signal<Target | null>(null);
export const tab = signal<BuilderTab>('spells');
const dragTab = signal<BuilderTab | null>(null);

export const spellDetail = createDetail<SpellName>(layout);
export const enemyDetail = createDetail<EnemyName>(layout);
export const pointDetail = createDetail<number>(layout);
export const zoneDetail = createDetail<number>(layout);
export const itemDetail = createDetail<number>(layout);
export const abilityDetail = createDetail<number>(layout);
export const gfDetail = createDetail<GfName>(layout);
/** The number of the shop. */
export const shopDetail = createDetail<number>(layout);
export const cardDetail = createDetail<number>(layout);
/** The number of the player. */
export const playerDetail = createDetail<number>(layout);
/** The section to which the details of a spell scroll. */
export const linkedSource = signal<{
  spell: SpellName;
  source: SpellSource;
} | null>(null);
/** The weapon to which a link goes. */
export const linkedWeapon = signal<number | null>(null);
/** The picture of a zone to which a link goes. */
export const linkedScene = signal<string | null>(null);
/** The map shows points and zones, for example "point-10" and "zone-93". */
export const mapDetail = createDetail<string>(layout);
export const SPELL_FILTERS = ['all', 'available'] as const;
export type SpellFilter = (typeof SPELL_FILTERS)[number];
export const spellFilter = signal<SpellFilter>('all');
/** How the tables of spells show the power of each value. */
export const POWER_VIEWS = ['none', 'line', 'best'] as const;
export type PowerView = (typeof POWER_VIEWS)[number];
export const isPowerView = (value: unknown): value is PowerView =>
  POWER_VIEWS.includes(value as PowerView);
export const powerView = signal<PowerView>('none');
export const ENEMY_FILTERS = [
  'all',
  'available',
  'story',
  'boss',
  'optional',
] as const;
export type EnemyFilter = (typeof ENEMY_FILTERS)[number];
export const enemyFilter = signal<EnemyFilter>('all');
export const pointFilter = signal<PointFilter>('all');
export const zoneFilter = signal<ZoneFilter>('all');
export const itemFilter = signal<ItemFilter>('all');
export const abilityFilter = signal<AbilityFilter>('all');
export const gfFilter = signal<GfFilter>('all');
export const shopFilter = signal<ShopFilter>('all');
export const playerFilter = signal<PlayerFilter>('all');
/** The list of cards that the user selected. Without it, the layout decides. */
export const selectedView = signal<CardView | null>(null);
export const cardView = computed<CardView>(
  () => selectedView.value ?? (layout.value === 'phone' ? 'album' : 'table'),
);
export const MAP_LAYERS = ['zones', 'points', 'entrances', 'enemies'] as const;
export type MapLayer = (typeof MAP_LAYERS)[number];
const FIRST_LAYERS: MapLayer[] = ['zones', 'points'];
export const mapLayers = signal<ReadonlySet<MapLayer>>(new Set(FIRST_LAYERS));
/** The tablet shows only the group of the shown stat. */
export const spellSort = createSort<Stat>(BaseStat.hp);
export const enemySort = createSort<EnemyColumn>(BaseStat.hp);
export const itemSort = createSort<ItemColumn>('price');
export const abilitySort = createSort<'points'>('points');
export const settingsOpen = signal(false);
export const spellFilterOpen = signal(false);
export const storyPickerOpen = signal(false);
/** It is true until the user selects their point of the story. Until then, the panels with spoilers do not open. */
export const storyQuestionOpen = signal(false);
/** The events with a name that the user wanted to see. */
export const revealedEvents = signal<ReadonlySet<number>>(new Set());
export const revealedEnemies = signal<ReadonlySet<EnemyName>>(new Set());
export const revealedZones = signal<ReadonlySet<number>>(new Set());
/** The other things that the user wanted to see, for example "item-7" or "shop-2". */
export const revealedNames = signal<ReadonlySet<string>>(new Set());
export const menuOpen = signal(false);
export const searchOpen = signal(false);
export const modelOpen = signal(false);
export const modelEnemy = signal<EnemyName | null>(null);

/** The dialogs with more information about a source of an item. */
export type SourceInfo =
  | { type: 'periods'; item: number; source: StorySource }
  | { type: 'giver' | 'others'; gift: Gift; item?: number; card?: number };
export const sourceInfo = signal<SourceInfo | null>(null);
export const sourceOpen = signal(false);

/** The dialog with the 3D model of a card player. */
export const modelPlayer = signal<number | null>(null);
export const playerModelOpen = signal(false);

/** The dialog with a 3D model of a Guardian Force. One of them has two models. */
export const modelGf = signal<{ gf: GfName; model: string } | null>(null);
export const gfModelOpen = signal(false);

/** The dialog with all the cards of a player. */
export const deckPlayer = signal<number | null>(null);
export const deckOpen = signal(false);

/** What a map of the chocobo forests shows. */
export interface ForestPlaces {
  marks: { letter: string; position: Position }[];
  /** The points of the first view. Without them, it has all the world. */
  inView?: Position[];
  route?: Position[];
}

/** A large picture of a place, or a large map of the world with some points. */
export type Viewer =
  | {
      type: 'picture';
      scene: string;
      zone: number;
      points: number[];
      /** The other pictures of the zone go to the list of zones. */
      isFixed?: boolean;
    }
  | { type: 'map'; title: string; points: number[]; zone?: number }
  | ({ type: 'forests'; title: string } & ForestPlaces);
export const viewer = signal<Viewer | null>(null);
export const viewerOpen = signal(false);

export const isVisible = (spell: SpellName) => !hiddenSpells.value.has(spell);
export const visibleCount = computed(() => ALL_SPELLS.filter(isVisible).length);

/** The calculations that use it repeat also after a change of the data. */
const storyOfEdition = computed(() => ({
  edition: edition.value,
  story: storyPoint.value,
}));
export const storyInData = () => storyOfEdition.value.story;

export const parties = computed(() => partiesAt(storyInData()));
export const party = computed(
  () =>
    parties.value.find(({ from }) => from === partyEvent.value) ??
    parties.value[0],
);
export const members = computed(() => party.value.members);
export const activeFighters = computed(() =>
  fighters.value.filter((name) => members.value.includes(name)),
);
export const situation = computed<Situation>(() => ({
  story: storyInData(),
  average: averageLevel(
    activeFighters.value.flatMap((name) => partyLevels.value[name] ?? []),
  ),
}));

const availableLevels = computed(
  () =>
    new Map(
      ALL_ENEMIES.filter((enemy) => isAvailable(enemy, situation.value)).map(
        (enemy) => [enemy, levelsOf(enemy, situation.value)],
      ),
    ),
);
export const availableEnemies = computed(() => [
  ...availableLevels.value.keys(),
]);
/** The enemies that the player finds up to the story point. */
export const filterEnemies = (filter: EnemyFilter) =>
  availableEnemies.value.filter((enemy) => {
    if (filter === 'all') return true;
    if (filter === 'available') return isPresent(enemy, situation.value);
    return ENEMIES[enemy].encounter === filter;
  });
/** The spells of the enemies, at the point of the story and with the levels of the party. */
const spellsOfEnemies = computed(
  () =>
    new Set(
      [...availableLevels.value].flatMap(([enemy, levels]) =>
        isPresent(enemy, situation.value) ? drawsAt(enemy, levels) : [],
      ),
    ),
);
const thingsFrom = (
  sources: ReadonlySet<SpellSource>,
  skipped?: ReadonlySet<number>,
) =>
  thingsAt(storyInData(), {
    hasSpell: (spell) =>
      (sources.has('enemy') && spellsOfEnemies.value.has(spell)) ||
      (sources.has('point') && hasDrawPoint(spell, storyPoint.value)),
    refinesItems: sources.has('refine'),
    refinesCards: sources.has('card'),
    skippedAbilities: skipped,
  });
const obtainableThings = computed(() => thingsFrom(new Set(SPELL_SOURCES)));
const countedThings = computed(() =>
  countedSources.value.size === SPELL_SOURCES.length &&
  !skippedAbilities.value.size
    ? obtainableThings.value
    : thingsFrom(countedSources.value, skippedAbilities.value),
);
export const availableItems = computed(() => obtainableThings.value.item);
export const isRefinable = computed(() =>
  refinableAt(storyPoint.value, obtainableThings.value),
);
export const isSourceAvailable = (spell: SpellName, source: SpellSource) => {
  if (source === 'enemy') return spellsOfEnemies.value.has(spell);
  if (source === 'point') return hasDrawPoint(spell, storyPoint.value);
  if (source === 'refine')
    return refinedIntoSpell(spell).some(isRefinable.value);
  return cardsForSpell(spell).some((card) => isCardUseful(spell, card));
};
/** The player can also change the item of the card into the spell. */
export const isCardUseful = (spell: SpellName, card: Refinement) =>
  isRefinable.value(card) && isUsefulCard(spell, card, storyPoint.value);
export const isObtainable = (spell: SpellName) =>
  countedThings.value.spell.has(spell);
const passesFilter = (spell: SpellName, filter: SpellFilter) =>
  isVisible(spell) && (filter === 'all' || isObtainable(spell));
export const countSpells = (filter: SpellFilter) =>
  ALL_SPELLS.filter((spell) => passesFilter(spell, filter)).length;
/** The tables of spells also have a filter of their own. */
export const isListed = (spell: SpellName) =>
  passesFilter(spell, spellFilter.value);
const bestListed = computed(() => {
  const listed = ALL_SPELLS.filter(isListed);
  return new Map(ALL_STATS.map((stat) => [stat, bestSpells(listed, stat)]));
});
/** The place of the spell between the ones of the table, from 1 to 3, if the user wants to see it. */
export const markedPlace = (spell: SpellName, stat: Stat) =>
  powerView.value === 'best'
    ? bestListed.value.get(stat)?.get(spell)
    : undefined;
/** The player can get the spell, but only with sources or abilities that do not count. */
export const needsSources = (spell: SpellName) =>
  !isObtainable(spell) && obtainableThings.value.spell.has(spell);

/** The enemies that come later in the story. The table shows them without names, if there are no spoilers. */
export const futureEnemies = computed(() =>
  showSpoilers.value
    ? []
    : ALL_ENEMIES.filter((enemy) => !availableLevels.value.has(enemy)).sort(
        (a, b) => firstStory(a) - firstStory(b),
      ),
);
export const isEnemyHidden = (enemy: EnemyName) =>
  !showSpoilers.value &&
  !availableLevels.value.has(enemy) &&
  !revealedEnemies.value.has(enemy);
export const revealEnemy = (enemy: EnemyName) => {
  revealedEnemies.value = new Set([...revealedEnemies.value, enemy]);
};
export const isZoneHidden = (id: number) =>
  !showSpoilers.value &&
  !revealedZones.value.has(id) &&
  stateOfZone(zoneOf(id), storyPoint.value) === 'later';
export const isAreaHidden = (area: Area) =>
  !showSpoilers.value &&
  isAreaLater(area, storyPoint.value) &&
  ![...revealedZones.value].some((id) => zoneOf(id).area === area);
export const hasRevealed = computed(
  () =>
    revealedEvents.value.size +
      revealedEnemies.value.size +
      revealedZones.value.size +
      revealedNames.value.size >
    0,
);
export const hideRevealed = () =>
  batch(() => {
    revealedEvents.value = new Set();
    revealedEnemies.value = new Set();
    revealedZones.value = new Set();
    revealedNames.value = new Set();
  });
export const revealZone = (id: number) => {
  revealedZones.value = new Set([...revealedZones.value, id]);
};
export type SecretKind =
  'item' | 'shop' | 'gift' | 'character' | 'card' | 'player' | 'gf';
const keyOf = (kind: SecretKind, id: string | number) => `${kind}-${id}`;
export const isSecretKey = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^(item|shop|gift|character|card|player|gf)-/.test(value);
const isSecret = (kind: SecretKind, id: string | number) =>
  !showSpoilers.value && !revealedNames.value.has(keyOf(kind, id));
const isLater = (periods: Period[]) =>
  stateAt(periods, storyPoint.value) === 'later';

export const isItemHidden = (id: number) =>
  isSecret('item', id) && isItemLater(id, storyPoint.value);
export const isGfHidden = (name: GfName) =>
  isSecret('gf', name) && !isGfAt(name, storyPoint.value);
export const isAbilityAvailable = (id: number) =>
  isAbilityAt(id, storyPoint.value);
export const isCardHidden = (id: number) =>
  isSecret('card', id) && isCardLater(id, storyPoint.value);
export const isCharacterHidden = (name: Character) =>
  isSecret('character', name) && isCharacterLater(name, storyPoint.value);
/** A shop of a dream opens before the story reaches its place, whose name is still a spoiler. */
export const isShopHidden = ({ number, periods, zone }: Shop) =>
  isSecret('shop', number) && (isLater(periods) || isZoneHidden(zone));
export const isPlayerHidden = ({ number, periods, zone }: CardPlayer) =>
  isSecret('player', number) && (isLater(periods) || isZoneHidden(zone));
export const isGiftHidden = ({ id }: Gift, periods: Period[]) =>
  isSecret('gift', id) && isLater(periods);

/** A shop or a gift shows also its zone. */
export const revealSecret = (
  kind: SecretKind,
  id: string | number,
  zone?: number,
) =>
  batch(() => {
    revealedNames.value = new Set([...revealedNames.value, keyOf(kind, id)]);
    if (zone !== undefined && isZoneHidden(zone)) revealZone(zone);
  });
export const revealShop = (number: number) =>
  revealSecret('shop', number, shopOf(number).zone);
export const revealPlayer = (number: number) =>
  revealSecret('player', number, playerOf(number).zone);
const HIDDEN = 'hidden-';
/**
 * The part of an address that names an entry. The browser shows it, so a hidden entry has only its place in the data.
 * That place is the same for all the users, because they share the addresses.
 */
const hashIn = <Name extends string>(
  names: readonly Name[],
  name: Name,
  isHidden: boolean,
) => (isHidden ? `${HIDDEN}${names.indexOf(name) + 1}` : name);
const nameInHash = <Name extends string>(
  names: readonly Name[],
  hash: string,
): Name | undefined =>
  hash.startsWith(HIDDEN)
    ? names[Number(hash.slice(HIDDEN.length)) - 1]
    : names.find((name) => name === hash);

export const enemyHash = (enemy: EnemyName) =>
  hashIn(ALL_ENEMIES, enemy, isEnemyHidden(enemy));
export const enemyOfHash = (hash: string) => nameInHash(ALL_ENEMIES, hash);
const ALL_GFS = GUARDIAN_FORCES.map(({ id }) => id);
export const gfHash = (gf: GfName) => hashIn(ALL_GFS, gf, isGfHidden(gf));
export const gfOfHash = (hash: string) => nameInHash(ALL_GFS, hash);
/** A link can show an enemy that is not available at the point of the story. */
export const enemyLevels = (enemy: EnemyName) =>
  availableLevels.value.get(enemy) ?? levelsOf(enemy, situation.value);
/** The levels of the enemy at the point of the story, for all the levels of the party. */
export const enemyLevelsForAnyParty = (enemy: EnemyName) =>
  levelsOf(enemy, { ...situation.value, average: null });
export const highestLevel = (enemy: EnemyName) =>
  Math.max(...enemyLevels(enemy));

/** The spell under the pointer or in movement, when it has no target slot yet. */
export const comparedSpell = computed(() => {
  if (held.value) return dropTarget.value ? null : held.value;
  return hover.value && !hover.value.target ? hover.value.spell : null;
});

export const activeSpell = computed(
  () => held.value ?? hover.value?.spell ?? null,
);

/** The junctions as they will be if the user completes the present action. */
export const nextJunctions = computed(() => {
  if (held.value)
    return dropTarget.value
      ? place(junctions.value, held.value, dropTarget.value, heldFrom.value)
      : junctions.value;
  return hover.value?.target
    ? place(junctions.value, hover.value.spell, hover.value.target)
    : junctions.value;
});

export const visibleTab = computed<BuilderTab>(() => {
  if (layout.value !== 'phone') return 'spells';
  return (dragging.value ? dragTab.value : null) ?? tab.value;
});

/** The slot that gets a spell when the user selects a value of this stat. */
export const slotForStat = (stat: Stat): Slot => {
  const selected = selectedSlot.value;
  if (selected && statOfSlot(selected) === stat) return selected;
  const slots = slotsOfStat(stat);
  return slots.find((slot) => !junctions.value[slot]) ?? slots[0];
};

export const cancelMove = () =>
  batch(() => {
    held.value = null;
    heldFrom.value = null;
    dropTarget.value = null;
    dragTab.value = null;
    dragging.value = false;
    hover.value = null;
  });

/** Ends all that belongs to one page, before a different page opens. */
export const closeTemporary = () =>
  batch(() => {
    cancelMove();
    spellDetail.open.value = false;
    enemyDetail.open.value = false;
    pointDetail.open.value = false;
    zoneDetail.open.value = false;
    mapDetail.open.value = false;
    itemDetail.open.value = false;
    shopDetail.open.value = false;
    cardDetail.open.value = false;
    playerDetail.open.value = false;
    abilityDetail.open.value = false;
    gfDetail.open.value = false;
    sourceOpen.value = false;
    deckOpen.value = false;
    playerModelOpen.value = false;
    gfModelOpen.value = false;
    viewerOpen.value = false;
    settingsOpen.value = false;
    spellFilterOpen.value = false;
    storyPickerOpen.value = false;
    menuOpen.value = false;
    searchOpen.value = false;
    modelOpen.value = false;
    mentions.value = [];
  });

export const openSearch = () =>
  batch(() => {
    closeTemporary();
    searchOpen.value = true;
  });

export const openModel = (enemy: EnemyName) =>
  batch(() => {
    modelEnemy.value = enemy;
    modelOpen.value = true;
  });

export const openSource = (next: SourceInfo) =>
  batch(() => {
    sourceInfo.value = next;
    sourceOpen.value = true;
  });

export const openDeck = (player: number) =>
  batch(() => {
    deckPlayer.value = player;
    deckOpen.value = true;
  });

export const openPlayerModel = (player: number) =>
  batch(() => {
    modelPlayer.value = player;
    playerModelOpen.value = true;
  });

export const openGfModel = (gf: GfName, model: string) =>
  batch(() => {
    modelGf.value = { gf, model };
    gfModelOpen.value = true;
  });

export const openViewer = (next: Viewer) =>
  batch(() => {
    viewer.value = next;
    viewerOpen.value = true;
  });

export const setLayer = (layer: MapLayer, isShown: boolean) => {
  const next = new Set(mapLayers.value);
  if (isShown) next.add(layer);
  else next.delete(layer);
  mapLayers.value = next;
};

/** Shows an entry of the map without the dialog of the phone, which covers the map. */
export const showOnMap = (key: string) =>
  batch(() => {
    mapDetail.shown.value = key;
    mapDetail.locked.value = layout.value === 'phone' ? null : key;
    mapTarget.value = key;
  });
/** The entries of the dialog of the mentions, from the first one to the one that it shows. */
export const mentions = signal<readonly Mention[]>([]);
/** The entry that a link puts in the middle of the map. */
export const mapTarget = signal<string | null>(null);

export const junction = (spell: SpellName, target: Target) =>
  batch(() => {
    junctions.value = place(junctions.value, spell, target, heldFrom.value);
    if (target !== 'out') selectedSlot.value = target;
    cancelMove();
  });

/** A click on a value of the table completes the selected slot, but does not select a different one. */
export const junctionFromTable = (spell: SpellName, target: Target) =>
  batch(() => {
    const selected = selectedSlot.value;
    junction(spell, target);
    selectedSlot.value = selected === target ? null : selected;
  });

export const releaseSlot = (slot: Slot) =>
  batch(() => {
    junctions.value = release(junctions.value, slot);
    hover.value = null;
  });

export const releaseAll = () =>
  batch(() => {
    junctions.value = {};
    selectedSlot.value = null;
    cancelMove();
  });

export const selectSlot = (slot: Slot) =>
  batch(() => {
    if (held.value) {
      junction(held.value, slot);
      selectedSlot.value = slot;
      return;
    }
    selectedSlot.value = selectedSlot.value === slot ? null : slot;
    tab.value = 'spells';
    hover.value = null;
  });

export const toggleInSelectedSlot = (spell: SpellName) => {
  const slot = selectedSlot.value;
  if (!slot) return;
  heldFrom.value = null;
  junction(spell, slotOfSpell(junctions.value, spell) === slot ? 'out' : slot);
};

export const lift = (spell: SpellName, from: Slot | null) =>
  batch(() => {
    cancelMove();
    held.value = spell;
    heldFrom.value = from;
    dragging.value = true;
  });

export const moveOver = (target: Target | null) =>
  batch(() => {
    dropTarget.value = target;
    if (target && target !== 'out') dragTab.value = tabOfSlot(target);
  });

/** Without a selected slot, the next one that the user selects gets the spell. */
export const hold = (spell: SpellName) => {
  if (held.value === spell) return cancelMove();
  batch(() => {
    lift(spell, null);
    park();
  });
};

/** The spell stays held after a long press, and the next selected slot gets it. */
export const park = () =>
  batch(() => {
    dragging.value = false;
    dropTarget.value = null;
  });

export const drop = () => {
  const target = dropTarget.value;
  const canDrop = target && (target !== 'out' || heldFrom.value);
  if (held.value && canDrop) junction(held.value, target);
  else cancelMove();
};

/** The columns of a different group hide the sorted one, so its sort stops. */
export const showGroup = (group: StatGroup) => {
  if (groupOfStat(spellSort.shown.value) === group) return;
  batch(() => {
    spellSort.sorted.value = null;
    spellSort.shown.value =
      ALL_STATS.find((stat) => groupOfStat(stat) === group) ?? BaseStat.hp;
  });
};

export const showSource = (spell: SpellName, source: SpellSource) =>
  batch(() => {
    spellDetail.lock(spell);
    linkedSource.value = { spell, source };
  });

export const setHidden = (spell: SpellName, hidden: boolean) => {
  const next = new Set(hiddenSpells.value);
  if (hidden) next.add(spell);
  else next.delete(spell);
  hiddenSpells.value = next;
};

export const setCounted = (source: SpellSource, counts: boolean) => {
  countedSources.value = new Set(
    SPELL_SOURCES.filter((other) =>
      other === source ? counts : countedSources.value.has(other),
    ),
  );
};

export const setSkipped = (abilities: Iterable<number>, skipped: boolean) => {
  const next = new Set(skippedAbilities.value);
  for (const ability of abilities) {
    if (skipped) next.add(ability);
    else next.delete(ability);
  }
  skippedAbilities.value = next;
};

export const showAllSpells = () => {
  hiddenSpells.value = new Set();
};

export const hideAllSpells = () => {
  hiddenSpells.value = new Set(ALL_SPELLS);
};

export const canFight = (name: Character) =>
  activeFighters.value.includes(name) ||
  activeFighters.value.length < PARTY_SIZE;

export const setFighter = (name: Character, fights: boolean) => {
  const others = fighters.value.filter((other) => other !== name);
  if (!fights) fighters.value = others;
  else if (canFight(name)) fighters.value = [...others, name];
};

/** A member with a new level also fights, if the party has a free place. */
export const setLevel = (name: Character, level: number | null) =>
  batch(() => {
    const { [name]: before, ...others } = partyLevels.value;
    partyLevels.value = level === null ? others : { ...others, [name]: level };
    if (level === null) setFighter(name, false);
    else if (before === undefined) setFighter(name, true);
  });

/** The player already knows the events before the selected point. */
export const isEventHidden = (story: number) =>
  !showSpoilers.value &&
  story >= storyPoint.value &&
  !isDiscStart(story) &&
  story !== LAST_POINT &&
  !revealedEvents.value.has(story);

export const revealEvent = (story: number) => {
  revealedEvents.value = new Set([...revealedEvents.value, story]);
};

export const selectStory = (story: number) =>
  batch(() => {
    storyPoint.value = story;
    partyEvent.value = null;
    storyPickerOpen.value = false;
  });

export const showAllStory = () =>
  batch(() => {
    showSpoilers.value = true;
    selectStory(LAST_POINT);
    storyQuestionOpen.value = false;
  });

/** The names are hidden immediately, also behind the question. */
export const startWithoutSpoilers = () =>
  batch(() => {
    showSpoilers.value = false;
    selectStory(ALL_POINTS[0]);
  });

export const resetStore = () =>
  batch(() => {
    cancelMove();
    junctions.value = {};
    hiddenSpells.value = new Set(DEFAULT_HIDDEN);
    showSpoilers.value = true;
    storyQuestionOpen.value = false;
    countedSources.value = new Set(SPELL_SOURCES);
    skippedAbilities.value = new Set();
    storyPoint.value = LAST_POINT;
    partyEvent.value = null;
    partyLevels.value = {};
    fighters.value = [];
    hideRevealed();
    spellFilter.value = 'all';
    enemyFilter.value = 'all';
    powerView.value = 'none';
    pointFilter.value = 'all';
    zoneFilter.value = 'all';
    itemFilter.value = 'all';
    shopFilter.value = 'all';
    playerFilter.value = 'all';
    selectedView.value = null;
    linkedWeapon.value = null;
    mapLayers.value = new Set(FIRST_LAYERS);
    mapTarget.value = null;
    linkedScene.value = null;
    selectedSlot.value = null;
    tab.value = 'spells';
    for (const state of [
      spellDetail,
      enemyDetail,
      pointDetail,
      zoneDetail,
      mapDetail,
      itemDetail,
      abilityDetail,
      gfDetail,
      shopDetail,
      cardDetail,
      playerDetail,
      spellSort,
      enemySort,
      itemSort,
    ])
      state.reset();
    closeTemporary();
    layout.value = 'computer';
  });
