import { batch, effect } from '@preact/signals';
import type { Page } from '@/i18n/routes';
import { isBoardRule, parseBoard } from '@/logic/arena';
import { isPlayer } from '@/logic/card-players';
import { isCardView } from '@/logic/cards';
import { isEnemy } from '@/logic/enemies';
import { isPeriodEnd } from '@/logic/items';
import { parseJunctions } from '@/logic/junctions';
import { isLevel } from '@/logic/levels';
import type { Mention } from '@/logic/mentions';
import { SPELL_ABILITIES, SPELL_SOURCES } from '@/logic/spell-sources';
import { isSpell } from '@/logic/spells';
import {
  ALL_CHARACTERS,
  isEvent,
  isStoryPoint,
  LAST_POINT,
} from '@/logic/story';
import { parseGfAbilities, parseGfs, parseLoadouts } from '@/logic/team';
import { isZone, parseEntry, zoneOf } from '@/logic/zones';
import { ALL_STATS, type Stat } from '@/models/stat';
import { simulator } from './arena';
import { mentionOf } from './mentions';
import { isPlaceInPage } from './place-in-page';
import { connectHistory, recorded, restoreSelection } from './selection';
import { startMatchAgainst } from './solver';
import {
  abilityDetail,
  abilityFilter,
  cardDetail,
  countedSources,
  enemyDetail,
  enemyFilter,
  fighters,
  gfDetail,
  gfFilter,
  held,
  hiddenSpells,
  isPowerView,
  isSecretKey,
  isStatic,
  itemDetail,
  itemFilter,
  junctions,
  type Layout,
  layout,
  linkedScene,
  linkedWeapon,
  mentions,
  partyEvent,
  partyLevels,
  playerDetail,
  playerFilter,
  pointDetail,
  pointFilter,
  powerView,
  revealedEnemies,
  revealedEvents,
  revealedNames,
  revealedZones,
  selectedView,
  setCounted,
  setLayer,
  shopDetail,
  shopFilter,
  showOnMap,
  showSpoilers,
  skippedAbilities,
  spellDetail,
  spellFilter,
  spellSort,
  storyPoint,
  storyQuestionOpen,
  zoneDetail,
  zoneFilter,
} from './store';
import { gfAbilities, loadouts, missingGfs, offerHash } from './team';

export const STORAGE_KEY = 'ff8-utils.state';
export const REVEALED_KEY = 'ff8-utils.revealed';
export const STORY_CONFIRMED_KEY = 'ff8-utils.story-confirmed';

// The CSS files use the same limits.
const COMPUTER = '(width >= 1240px) and (pointer: fine)';
const PHONE = '(width < 700px)';

const restore = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!saved) return;
    junctions.value = parseJunctions(saved.junctions);
    if (Array.isArray(saved.hidden))
      hiddenSpells.value = new Set(saved.hidden.filter(isSpell));
    showSpoilers.value = saved.spoilers !== false;
    if (Array.isArray(saved.sources))
      countedSources.value = new Set(
        SPELL_SOURCES.filter((source) => saved.sources.includes(source)),
      );
    // The states of the first versions have only the cards.
    else setCounted('card', saved.countsCards !== false);
    if (Array.isArray(saved.skippedAbilities))
      skippedAbilities.value = new Set(
        SPELL_ABILITIES.filter((id) => saved.skippedAbilities.includes(id)),
      );
    if (isStoryPoint(saved.story)) storyPoint.value = saved.story;
    if (isPowerView(saved.power)) powerView.value = saved.power;
    if (isCardView(saved.cards)) selectedView.value = saved.cards;
    if (isEvent(saved.party)) partyEvent.value = saved.party;
    const levels = Object(saved.levels);
    partyLevels.value = Object.fromEntries(
      ALL_CHARACTERS.filter((name) => isLevel(levels[name])).map((name) => [
        name,
        levels[name],
      ]),
    );
    const team = Object(saved.team);
    loadouts.value = parseLoadouts(team.members);
    gfAbilities.value = parseGfAbilities(team.abilities);
    missingGfs.value = new Set(parseGfs(team.missing));
    const arena = Object(saved.arena);
    simulator.board.value = parseBoard(arena.board);
    if (Array.isArray(arena.rules))
      simulator.boardRules.value = new Set(arena.rules.filter(isBoardRule));
    if (Array.isArray(saved.fighters))
      fighters.value = ALL_CHARACTERS.filter((name) =>
        saved.fighters.includes(name),
      );
  } catch {
    // The storage is not available or its data is not JSON: the first values stay.
  }
};

const save = () => {
  const state = JSON.stringify({
    junctions: junctions.value,
    hidden: [...hiddenSpells.value],
    spoilers: showSpoilers.value,
    sources: [...countedSources.value],
    skippedAbilities: [...skippedAbilities.value],
    story: storyPoint.value,
    party: partyEvent.value,
    power: powerView.value,
    cards: selectedView.value,
    levels: partyLevels.value,
    fighters: fighters.value,
    team: {
      members: loadouts.value,
      abilities: gfAbilities.value,
      missing: [...missingGfs.value],
    },
    arena: {
      board: simulator.board.value,
      rules: [...simulator.boardRules.value],
    },
  });
  try {
    localStorage.setItem(STORAGE_KEY, state);
  } catch {
    // The storage is full or not available: the page works without it.
  }
};

/** Call it after `restore`. */
const restoreQuestion = () => {
  let confirmed: string | null = null;
  try {
    confirmed = localStorage.getItem(STORY_CONFIRMED_KEY);
  } catch {
    // As in `restore`.
  }
  // The users of the versions without the question can have a point that is not the first value.
  storyQuestionOpen.value =
    confirmed === null ? storyPoint.value === LAST_POINT : confirmed !== 'true';
};

const saveQuestion = () => {
  const confirmed = String(!storyQuestionOpen.value);
  try {
    localStorage.setItem(STORY_CONFIRMED_KEY, confirmed);
  } catch {
    // As in `save`.
  }
};

/** The names that the user shows stay until the user closes the tab. */
const restoreSession = () => {
  try {
    const { events, enemies, names, zones } = Object(
      JSON.parse(sessionStorage.getItem(REVEALED_KEY) ?? 'null'),
    );
    if (Array.isArray(events))
      revealedEvents.value = new Set(
        events.filter((story) => isEvent(story) || isPeriodEnd(story)),
      );
    if (Array.isArray(enemies))
      revealedEnemies.value = new Set(enemies.filter(isEnemy));
    if (Array.isArray(zones))
      revealedZones.value = new Set(zones.filter(isZone));
    if (Array.isArray(names))
      revealedNames.value = new Set(names.filter(isSecretKey));
  } catch {
    // As in `restore`.
  }
};

const saveSession = () => {
  const revealed = JSON.stringify({
    events: [...revealedEvents.value],
    enemies: [...revealedEnemies.value],
    zones: [...revealedZones.value],
    names: [...revealedNames.value],
  });
  try {
    sessionStorage.setItem(REVEALED_KEY, revealed);
  } catch {
    // As in `save`.
  }
};

const watchLayout = () => {
  const computer = matchMedia(COMPUTER);
  const phone = matchMedia(PHONE);
  const update = () => {
    const next: Layout = phone.matches
      ? 'phone'
      : computer.matches
        ? 'computer'
        : 'tablet';
    layout.value = next;
    isStatic.value = false;
  };
  update();
  computer.addEventListener('change', update);
  phone.addEventListener('change', update);
  return () => {
    computer.removeEventListener('change', update);
    phone.removeEventListener('change', update);
  };
};

/** Shows an entry in its list. The filter of the list can hide the entry of a link. */
const showInList = (mention: Mention) => {
  switch (mention.kind) {
    case 'spell':
      spellFilter.value = 'all';
      return spellDetail.lock(mention.id);
    case 'enemy':
      enemyFilter.value = 'all';
      return enemyDetail.lock(mention.id);
    case 'gf':
      gfFilter.value = 'all';
      return gfDetail.lock(mention.id);
    case 'ability':
      abilityFilter.value = 'all';
      return abilityDetail.lock(mention.id);
    case 'item':
      itemFilter.value = 'all';
      return itemDetail.lock(mention.id);
    case 'shop':
      shopFilter.value = 'all';
      linkedWeapon.value = mention.weapon ?? null;
      return shopDetail.lock(mention.id);
    case 'card':
      return cardDetail.lock(mention.id);
    case 'player':
      playerFilter.value = 'all';
      return playerDetail.lock(mention.id);
    case 'zone':
      zoneFilter.value = 'all';
      linkedScene.value = mention.scene ?? null;
      return zoneDetail.lock(mention.id);
    case 'point':
      pointFilter.value = 'all';
      return pointDetail.lock(mention.id);
  }
};

const readMapEntry = (name: string) => {
  const entry = parseEntry(name);
  if (!entry) return;
  const { kind, id } = entry;
  if (kind === 'point') setLayer('points', true);
  else setLayer(zoneOf(id).cells ? 'zones' : 'entrances', true);
  showOnMap(`${kind}-${id}`);
};

const readOpponent = (name: string) => {
  const number = Number(/^player-(\d+)$/.exec(name)?.[1]);
  if (isPlayer(number)) startMatchAgainst(number);
};

/** These pages show the same entries as a list. */
const LISTS: Partial<Record<Page, Page>> = {
  best: 'spellList',
  shopMatrix: 'shopList',
};

/**
 * A link can name a spell to junction (builder), a spell to show or a stat to sort by (spells list),
 * an enemy to show (enemies list), a draw point or a zone (their lists and the map), an item (items list),
 * a shop or a weapon (shops list), a card (cards list), a card player (players list and match solver), an
 * ability or a Guardian Force (their lists), or contain a full build of a team.
 */
export const readHash = (hash: string, page: Page) => {
  const name = hash.slice(1);
  if (!name || isPlaceInPage(hash)) return;
  const mention = mentionOf(LISTS[page] ?? page, hash);
  mentions.value = [];
  if (mention) showInList(mention);
  if (page === 'builder' && isSpell(name)) {
    spellFilter.value = 'all';
    held.value = name;
  }
  if (page === 'spellList' && ALL_STATS.includes(name as Stat)) {
    spellFilter.value = 'all';
    spellSort.by(name as Stat);
  }
  if (page === 'team') offerHash(name);
  if (page === 'map') readMapEntry(name);
  if (page === 'solver') readOpponent(name);
  history.replaceState(history.state, '', location.pathname);
};

/** Connects the state to the browser, after the page has its first values. */
export const connectBrowser = (page: Page) => {
  const stopLayout = batch(() => {
    restore();
    restoreQuestion();
    restoreSession();
    const stop = watchLayout();
    // The layout decides how the details open.
    if (recorded()) restoreSelection(page);
    else readHash(location.hash, page);
    return stop;
  });
  const stopHistory = connectHistory(page);
  const stopSave = effect(save);
  const stopSaveQuestion = effect(saveQuestion);
  const stopSaveSession = effect(saveSession);
  return () => {
    stopLayout();
    stopHistory();
    stopSave();
    stopSaveQuestion();
    stopSaveSession();
  };
};
