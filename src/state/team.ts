import { batch, computed, signal } from '@preact/signals';
import { isGfAt } from '@/logic/availability';
import {
  type Build,
  buildOfCode,
  buildOfFile,
  codeOfBuild,
  fileOfBuild,
} from '@/logic/build-code';
import { partyForBuild, pointsForBuild } from '@/logic/build-story';
import { distribute } from '@/logic/gf-distribution';
import {
  abilityOf,
  type GfName,
  GUARDIAN_FORCES,
} from '@/logic/guardian-forces';
import type { Slot } from '@/logic/slots';
import {
  ALL_CHARACTERS,
  type Character,
  LAST_POINT,
  PARTY_SIZE,
} from '@/logic/story';
import {
  type AbilityGroup,
  abilitiesOf,
  allAbilities,
  EMPTY_LOADOUT,
  type GfAbilities,
  groupOfAbility,
  isLoadoutEmpty,
  kitOf,
  type Loadout,
  type Loadouts,
  MOST_COPIES,
  NO_ABILITY,
  type StatInput,
  slotGains,
  statsOf,
  withAbility,
  withJunction,
  withoutJunction,
  withStock,
} from '@/logic/team';
import type { SpellName } from '@/models/spell';
import {
  activeFighters,
  fighters,
  members,
  partyEvent,
  partyLevels,
  selectStory,
  setFighter,
  setLevel,
  showSpoilers,
  situation,
  startWithoutSpoilers,
  storyInData,
  storyPoint,
  storyQuestionOpen,
} from './store';

export const loadouts = signal<Loadouts>({});
export const gfAbilities = signal<GfAbilities>({});
/** The Guardian Forces that the player does not have. */
export const missingGfs = signal<ReadonlySet<GfName>>(new Set());

const selectedMember = signal<Character | null>(null);
export const shownMember = computed(
  () =>
    members.value.find((name) => name === selectedMember.value) ??
    members.value[0],
);
/** The slot that gets the next spell. */
export const teamSlot = signal<Slot | null>(null);

export interface AbilitySlot {
  group: AbilityGroup;
  position: number;
}
/** The slot that gets the next ability. */
export const abilitySlot = signal<AbilitySlot | null>(null);
/** The things that the list next to the member shows. */
export const listShown = signal<'spells' | 'abilities'>('spells');
const deselectSlots = () => {
  teamSlot.value = null;
  abilitySlot.value = null;
};
export const showList = (list: 'spells' | 'abilities') =>
  batch(() => {
    if (listShown.value !== list) deselectSlots();
    listShown.value = list;
  });

export const editedGf = signal<GfName | null>(null);
export const gfEditorOpen = signal(false);
/** The list of the abilities that an item teaches to the edited Guardian Force. */
export const abilityPickerOpen = signal(false);
/** The list of the weapons of the shown member. */
export const weaponPickerOpen = signal(false);
export const shareOpen = signal(false);
export const offerOpen = signal(false);
/** The build of a link or of a file. Null is one that the page cannot read. */
export const offeredBuild = signal<Build | null>(null);
/** The build before the last large change. */
export const previousBuild = signal<Build | null>(null);

export const isLastBattle = computed(() => storyPoint.value === LAST_POINT);
export const gfsAtPoint = computed(() =>
  GUARDIAN_FORCES.map(({ id }) => id).filter((name) =>
    isGfAt(name, storyInData()),
  ),
);
export const ownGfs = computed(() =>
  gfsAtPoint.value.filter((name) => !missingGfs.value.has(name)),
);
/** The members that the first suggestion is for. */
export const mainMembers = computed(() =>
  activeFighters.value.length
    ? activeFighters.value
    : members.value.slice(0, PARTY_SIZE),
);

const savedLoadout = (name: Character): Loadout =>
  loadouts.value[name] ?? EMPTY_LOADOUT;
/** Without the Guardian Forces that the player does not have at the point of the story. */
export const loadoutOf = (name: Character): Loadout => {
  const loadout = savedLoadout(name);
  return {
    ...loadout,
    gfs: loadout.gfs.filter((gf) => ownGfs.value.includes(gf)),
  };
};
export const kitOfLoadout = (loadout: Loadout) =>
  kitOf(loadout, gfAbilities.value);
export const kitOfMember = (name: Character) => kitOfLoadout(loadoutOf(name));
export const ownerOf = (gf: GfName) =>
  ALL_CHARACTERS.find((name) => loadouts.value[name]?.gfs.includes(gf));

const LOWEST_LEVEL = 1;
export const levelOfMember = (name: Character) =>
  partyLevels.value[name] ?? situation.value.average ?? LOWEST_LEVEL;
export const statsOfMember = (
  name: Character,
  changes: Partial<StatInput> = {},
) => {
  const { stock, weapon } = loadoutOf(name);
  const { equipped, junctions } = kitOfMember(name);
  return statsOf(name, {
    level: levelOfMember(name),
    stock,
    weapon,
    junctions,
    equipped: equipped.ids,
    ...changes,
  });
};

const change = (name: Character, next: (loadout: Loadout) => Loadout) => {
  loadouts.value = { ...loadouts.value, [name]: next(savedLoadout(name)) };
};

export const selectMember = (name: Character) =>
  batch(() => {
    if (shownMember.value !== name) deselectSlots();
    selectedMember.value = name;
  });
export const selectTeamSlot = (slot: Slot) =>
  batch(() => {
    showList('spells');
    teamSlot.value = teamSlot.value === slot ? null : slot;
  });
export const isAbilitySlot = (group: AbilityGroup, position: number) =>
  abilitySlot.value?.group === group && abilitySlot.value.position === position;
export const selectAbilitySlot = (slot: AbilitySlot) =>
  batch(() => {
    showList('abilities');
    abilitySlot.value = isAbilitySlot(slot.group, slot.position) ? null : slot;
  });

/** The present main members become the fighters before a change, so that the others do not leave. */
const keepMainMembers = () => {
  if (!activeFighters.value.length)
    fighters.value = [...fighters.value, ...mainMembers.value];
};
export const setMain = (name: Character, isMain: boolean) =>
  batch(() => {
    keepMainMembers();
    setFighter(name, isMain);
  });
export const setMemberLevel = (name: Character, level: number | null) =>
  batch(() => {
    keepMainMembers();
    const before = fighters.value;
    setLevel(name, level);
    fighters.value = before;
  });

export const linkGf = (gf: GfName, owner: Character | null) => {
  const next = Object.fromEntries(
    Object.entries(loadouts.value).map(([name, loadout]) => [
      name,
      { ...loadout, gfs: loadout.gfs.filter((other) => other !== gf) },
    ]),
  ) as Loadouts;
  if (owner) {
    const loadout = next[owner] ?? EMPTY_LOADOUT;
    next[owner] = { ...loadout, gfs: [...loadout.gfs, gf] };
  }
  loadouts.value = next;
};
export const setGfMissing = (gf: GfName, isMissing: boolean) =>
  batch(() => {
    const next = new Set(missingGfs.value);
    if (isMissing) next.add(gf);
    else next.delete(gf);
    missingGfs.value = next;
    if (isMissing) linkGf(gf, null);
  });

export const setAbilities = (gf: GfName, abilities: number[]) => {
  gfAbilities.value = { ...gfAbilities.value, [gf]: abilities };
};
export const setLearned = (gf: GfName, ability: number, isLearned: boolean) => {
  const others = abilitiesOf(gf, gfAbilities.value).filter(
    (id) => id !== ability,
  );
  setAbilities(gf, isLearned ? [...others, ability] : others);
};
/** The abilities of a new game. */
export const forgetChanges = (gf: GfName) => {
  const { [gf]: _, ...others } = gfAbilities.value;
  gfAbilities.value = others;
};
export const openGfEditor = (gf: GfName) =>
  batch(() => {
    editedGf.value = gf;
    gfEditorOpen.value = true;
  });

export const setStock = (name: Character, spell: SpellName, copies: number) =>
  change(name, (loadout) => withStock(loadout, spell, copies));
export const addSpell = (name: Character, spell: SpellName) => {
  if (!loadoutOf(name).stock[spell]) setStock(name, spell, MOST_COPIES);
};
export const junctionToMember = (
  name: Character,
  spell: SpellName,
  slot: Slot,
  from: Slot | null = null,
) => change(name, (loadout) => withJunction(loadout, spell, slot, from));
export const releaseTeamSlot = (name: Character, slot: Slot) =>
  change(name, (loadout) => withoutJunction(loadout, slot));
export const setWeapon = (name: Character, weapon: number) =>
  change(name, (loadout) => ({ ...loadout, weapon }));
/** Puts an ability in a slot, or in the first empty one. Null is an ability that does not fit. */
const equipping = (name: Character, id: number, slot?: AbilitySlot | null) => {
  const group = groupOfAbility(abilityOf(id));
  if (!group) return null;
  const { available, ids } = kitOfMember(name)[group];
  if (!available.includes(id)) return null;
  const isSelected = slot?.group === group && slot.position < ids.length;
  if (!isSelected && ids.includes(id)) return null;
  const position = isSelected ? slot.position : ids.indexOf(NO_ABILITY);
  if (position < 0) return null;
  return (loadout: Loadout): Loadout => ({
    ...loadout,
    [group]: withAbility(ids, id, position),
  });
};
export const canEquip = (name: Character, id: number) =>
  equipping(name, id, abilitySlot.value) !== null;
export const equip = (name: Character, id: number) =>
  batch(() => {
    const next = equipping(name, id, abilitySlot.value);
    if (!next) return;
    change(name, next);
    abilitySlot.value = null;
  });
export const unequip = (name: Character, id: number) =>
  change(name, (loadout) => {
    const without = (ids: number[]) =>
      ids.map((other) => (other === id ? NO_ABILITY : other));
    return {
      ...loadout,
      commands: without(loadout.commands),
      equipped: without(loadout.equipped),
    };
  });

export const presentBuild = (): Build => ({
  story: storyPoint.value,
  party: partyEvent.value,
  levels: partyLevels.value,
  fighters: [...fighters.value],
  members: loadouts.value,
  abilities: gfAbilities.value,
  missing: [...missingGfs.value],
});
const show = (build: Build) => {
  storyPoint.value = build.story;
  partyEvent.value = build.party;
  partyLevels.value = build.levels;
  fighters.value = build.fighters;
  loadouts.value = build.members;
  gfAbilities.value = build.abilities;
  missingGfs.value = new Set(build.missing);
  deselectSlots();
};
/** Does a large change that the user can undo. */
const withUndo = (action: () => void) =>
  batch(() => {
    previousBuild.value = presentBuild();
    action();
  });
export const undo = () =>
  batch(() => {
    if (previousBuild.value) show(previousBuild.value);
    previousBuild.value = null;
  });

export const isBuildEmpty = computed(
  () =>
    Object.values(loadouts.value).every(isLoadoutEmpty) &&
    !Object.keys(gfAbilities.value).length &&
    !missingGfs.value.size,
);

/** The story point and the levels are settings of the site, so they stay. */
export const clearBuild = () =>
  withUndo(() => {
    loadouts.value = {};
    gfAbilities.value = {};
    missingGfs.value = new Set();
    deselectSlots();
  });

export const teachAll = () =>
  withUndo(() => {
    gfAbilities.value = {
      ...gfAbilities.value,
      ...Object.fromEntries(
        ownGfs.value.map((gf) => [
          gf,
          [
            ...new Set([
              ...abilitiesOf(gf, gfAbilities.value),
              ...allAbilities(gf),
            ]),
          ],
        ]),
      ),
    };
  });

/** Gives all the Guardian Forces to some members. The other members have none after it. */
export const suggest = (names: Character[]) =>
  withUndo(() => {
    const suggested = distribute(ownGfs.value, names, gfAbilities.value);
    loadouts.value = Object.fromEntries(
      ALL_CHARACTERS.filter(
        (name) => loadouts.value[name] || suggested[name],
      ).map((name) => [
        name,
        { ...savedLoadout(name), gfs: suggested[name] ?? [] },
      ]),
    );
  });

const HASH = 'build-';
export const linkOfBuild = (address: string) =>
  `${address}#${HASH}${codeOfBuild(presentBuild())}`;
export const fileOfTeam = () => fileOfBuild(presentBuild());

/** A build of another person replaces the one of the user only after a question. */
const offer = (build: Build | null) =>
  batch(() => {
    offeredBuild.value = build;
    offerOpen.value = true;
  });
export const offerHash = (name: string) => {
  if (name.startsWith(HASH)) offer(buildOfCode(name.slice(HASH.length)));
};
export const offerFile = (text: string) => offer(buildOfFile(text));

interface StoryChoice {
  story: number;
  party: number | null;
  spoilers: boolean;
}
/** The settings of the user before they started to select a point for the offered build. */
const choiceBefore = signal<StoryChoice | null>(null);
export const isPickingForOffer = computed(() => choiceBefore.value !== null);

export const isOfferPossible = computed(
  () =>
    offeredBuild.value !== null &&
    partyForBuild(offeredBuild.value, storyInData()) !== undefined,
);
/** The user has no story point yet, or cannot have the team at it. */
export const offerNeedsStory = computed(
  () =>
    offeredBuild.value !== null &&
    (storyQuestionOpen.value || !isOfferPossible.value),
);
const offerPoints = computed(() =>
  offeredBuild.value ? pointsForBuild(offeredBuild.value) : [],
);
/** The next point with the team. If there is none, the first one of all the story. */
export const firstOfferPoint = computed(
  () =>
    offerPoints.value.find(
      (story) => storyQuestionOpen.value || story >= storyPoint.value,
    ) ?? offerPoints.value[0],
);

export const pickStoryForOffer = () =>
  batch(() => {
    choiceBefore.value = {
      story: storyPoint.value,
      party: partyEvent.value,
      spoilers: showSpoilers.value,
    };
    if (storyQuestionOpen.value) startWithoutSpoilers();
  });
export const stopPickingForOffer = () =>
  batch(() => {
    const before = choiceBefore.value;
    if (!before) return;
    storyPoint.value = before.story;
    partyEvent.value = before.party;
    showSpoilers.value = before.spoilers;
    choiceBefore.value = null;
  });
export const closeOffer = () =>
  batch(() => {
    stopPickingForOffer();
    offerOpen.value = false;
  });

/** The story point is a choice of the user, so the build does not change it, and "undo" keeps it. */
export const acceptOffer = (story = storyPoint.value) =>
  batch(() => {
    const build = offeredBuild.value;
    if (build) {
      if (story !== storyPoint.value) selectStory(story);
      const party = partyForBuild(build, story)?.from ?? partyEvent.value;
      withUndo(() => show({ ...build, story, party }));
      storyQuestionOpen.value = false;
    }
    choiceBefore.value = null;
    offerOpen.value = false;
  });
export const acceptOfferWithSpoilers = () =>
  batch(() => {
    showSpoilers.value = true;
    acceptOffer(offerPoints.value.at(-1));
  });
export const acceptOfferUntilPossible = () =>
  batch(() => {
    showSpoilers.value = false;
    acceptOffer(firstOfferPoint.value);
  });

/** The thing that the pointer moves. */
export type TeamThing =
  | { kind: 'gf'; name: GfName }
  | { kind: 'spell'; name: SpellName; from?: Slot }
  | { kind: 'ability'; id: number };
export const teamHeld = signal<TeamThing | null>(null);
export const teamTarget = signal<string | null>(null);
export const cancelTeamDrag = () =>
  batch(() => {
    teamHeld.value = null;
    teamTarget.value = null;
  });

const MEMBER_TARGET = 'member-';
const SLOT_TARGET = 'slot-';
const ABILITY_TARGET = 'ability-';
export const memberTarget = (name: Character) => `${MEMBER_TARGET}${name}`;
export const slotTarget = (slot: Slot) => `${SLOT_TARGET}${slot}`;
export const abilityTarget = ({ group, position }: AbilitySlot) =>
  `${ABILITY_TARGET}${group}-${position}`;
const parseTarget = (target: string) => {
  const isOf = (kind: string) => target.startsWith(kind);
  return {
    member: isOf(MEMBER_TARGET)
      ? (target.slice(MEMBER_TARGET.length) as Character)
      : shownMember.value,
    slot: isOf(SLOT_TARGET) ? (target.slice(SLOT_TARGET.length) as Slot) : null,
    ability: isOf(ABILITY_TARGET)
      ? {
          group: target.split('-')[1] as AbilityGroup,
          position: Number(target.split('-')[2]),
        }
      : null,
  };
};

/** The member that gets the Guardian Force under the pointer. */
const receiver = computed((): Character | null => {
  const target = teamTarget.value;
  if (teamHeld.value?.kind !== 'gf' || !target) return null;
  return parseTarget(target).member;
});
/** The panel shows the receiver while the user drags a Guardian Force. */
export const panelMember = computed(() => receiver.value ?? shownMember.value);
export const heldGains = computed(() => {
  const thing = teamHeld.value;
  if (thing?.kind !== 'gf' || !receiver.value) return {};
  return slotGains(
    thing.name,
    loadoutOf(receiver.value).gfs,
    gfAbilities.value,
  );
});

/** The member that changes if the user drops the spell or the ability, and its next loadout. */
const heldChange = computed(() => {
  const [thing, target] = [teamHeld.value, teamTarget.value];
  if (!thing || thing.kind === 'gf' || !target) return null;
  const { ability, member, slot } = parseTarget(target);
  if (thing.kind === 'ability') {
    const next = equipping(member, thing.id, ability);
    return next && { member, next };
  }
  if (slot && !kitOfMember(member).slots.includes(slot)) return null;
  const { from, name: spell } = thing;
  const next = (loadout: Loadout) => {
    if (slot) return withJunction(loadout, spell, slot, from);
    return loadout.stock[spell]
      ? loadout
      : withStock(loadout, spell, MOST_COPIES);
  };
  return { member, next };
});
/** The loadout of the shown member after the user drops the thing. */
export const heldLoadout = computed(() => {
  const held = heldChange.value;
  return held?.member === shownMember.value
    ? held.next(loadoutOf(held.member))
    : null;
});

export const dropTeamThing = () =>
  batch(() => {
    const [thing, target] = [teamHeld.value, teamTarget.value];
    const held = heldChange.value;
    cancelTeamDrag();
    if (thing?.kind === 'gf' && target)
      linkGf(thing.name, parseTarget(target).member);
    if (held) change(held.member, held.next);
  });

export const closeTeam = () =>
  batch(() => {
    cancelTeamDrag();
    abilityPickerOpen.value = false;
    weaponPickerOpen.value = false;
    gfEditorOpen.value = false;
    shareOpen.value = false;
    closeOffer();
  });
export const resetTeam = () =>
  batch(() => {
    closeTeam();
    loadouts.value = {};
    gfAbilities.value = {};
    missingGfs.value = new Set();
    previousBuild.value = null;
    selectedMember.value = null;
    deselectSlots();
    listShown.value = 'spells';
  });
