// Find the first story value at which the player can fight in each battle.
import { DISC_STORY } from './access.mts';
import drawPoints from './output/draw-points.json' with { type: 'json' };
import encounters from './output/encounters.json' with { type: 'json' };
import fieldRewards from './output/field-rewards.json' with { type: 'json' };
import fields from './output/fields.json' with { type: 'json' };
import names from './output/names.json' with { type: 'json' };
import world from './output/world.json' with { type: 'json' };
import { type Encounter, SPELL_KEYS } from './tables.mts';

/** Why a first story value is correct. The tests compare each proof with the data of the discs. */
export type Proof =
  /** The scripts of this field set the story to the value. */
  | { event: string }
  /** The world map opens the entrance to this field at the value. */
  | { entrance: string }
  /** The scripts of this field give this item at the value. */
  | { item: number; field: string }
  /** The disc starts at the value. */
  | { disc: number }
  /** The discs do not prove the value. */
  | { estimate: string };

export interface Rule {
  from: number;
  proof: Proof;
}
interface FieldRule extends Rule {
  fields: RegExp;
}
interface BattleRule extends Rule {
  battles: number[];
}
interface RegionRule extends Rule {
  regions: number[];
}

const START: Rule = { from: 0, proof: { estimate: 'the game starts here' } };
const GALBADIA: Rule = { from: 315, proof: { event: 'gwroad1' } };
const GARDEN: Rule = { from: 750, proof: { event: 'bgsido_7' } };
const ESTHAR: Rule = { from: 1750, proof: { event: 'ewbrdg1' } };
const LUNAR_CRY: Rule = { from: 3150, proof: { event: 'eaplane1' } };
const RAGNAROK: Rule = {
  from: 3500,
  proof: { estimate: 'the player must fly the Ragnarok to get there' },
};

/** A scripted battle comes immediately before the story value that its script sets. */
export const BATTLE_RULES: BattleRule[] = [
  { battles: [840], from: 498, proof: { event: 'bggate_5' } },
  { battles: [62], from: 170, proof: { event: 'bgsecr_2' } },
  { battles: [94], from: 24, proof: { event: 'bdin5' } },
  { battles: [0, 1, 3, 4], from: 65, proof: { event: 'dosea_2' } },
  { battles: [20], from: 92, proof: { event: 'doopen_2' } },
  { battles: [29], from: 117, proof: { event: 'doani3_1' } },
  {
    battles: [9, 10, 13, 26, 27, 28],
    from: 122,
    proof: { event: 'doani4_2' },
  },
  { battles: [104], from: 255, proof: { event: 'tiagit2' } },
  { battles: [136, 195], from: 390, proof: { event: 'glgatei2' } },
  { battles: [151], from: 429, proof: { event: 'gpbig1' } },
  { battles: [161], from: 446, proof: { event: 'gpexit1' } },
  { battles: [166], from: 469, proof: { event: 'gmtika5' } },
  { battles: [171, 179], from: 470, proof: { event: 'gmtika2' } },
  { battles: [175], from: 473, proof: { event: 'gmcont1' } },
  { battles: [164], from: 479, proof: { event: 'gmpark1' } },
  { battles: [79], from: 541, proof: { event: 'bgmd3_1' } },
  { battles: [135], from: 647, proof: { event: 'fhtown23' } },
  { battles: [194], from: 648, proof: { event: 'fhtown23' } },
  { battles: [119], from: 894, proof: { event: 'gggroen2' } },
  { battles: [120], from: 895, proof: { event: 'ggwitch2' } },
  { battles: [812], from: 1220, proof: { event: 'tvglen5' } },
  { battles: [216], from: 1715, proof: { event: 'elroad2' } },
  { battles: [794], from: 3802, proof: { event: 'ebinto1' } },
  { battles: [795], from: 3850, proof: { event: 'ebcont2' } },
  { battles: [796], from: 3855, proof: { event: 'ebcont1' } },
  /** An item starts the battle of the lamp. */
  { battles: [811], from: 205, proof: { item: 168, field: 'bgsido_2' } },
  /** The last flying object and its pilot come after the four others, and one of them is in Esthar. */
  { battles: [749, 750], ...ESTHAR },
  { battles: [712], ...RAGNAROK },
];

/** Neither a field nor the world map has these battles in its tables or scripts. */
const OTHER_BATTLES = [712, 811];

/** The first rule that has the name of the field is the correct one. */
export const FIELD_RULES: FieldRule[] = [
  { fields: /^bd/, from: 22, proof: { event: 'bdin1' } },
  { fields: /^bgmon/, ...START },
  { fields: /^bgmd/, from: 525, proof: { event: 'bgmdele2' } },
  { fields: /^bgmast/, from: 610, proof: { event: 'bgmast_1' } },
  {
    fields: /^bg(hall1a|hall2a|kote_[235]|2f_1a|2f_[1-3]1)$/,
    from: 858,
    proof: { event: 'bgsido_4' },
  },
  { fields: /^bgroom_[13]$/, from: 880, proof: { event: 'bgroom_3' } },
  { fields: /^bg/, from: 498, proof: { event: 'bggate_5' } },
  { fields: /^bc/, ...GARDEN },
  {
    fields: /^(cd|eb(exit[1-5]|road\d1)$)/,
    from: 290,
    proof: { event: 'tigate1' },
  },
  { fields: /^domt3_3$/, from: 92, proof: { event: 'doopen_2' } },
  { fields: /^doani1_1$/, from: 111, proof: { event: 'doani1_1' } },
  { fields: /^do/, from: 125, proof: { event: 'doan1_2' } },
  { fields: /^gw/, from: 216, proof: { event: 'gwgrass1' } },
  { fields: /^ti/, from: 245, proof: { event: 'tiagit4' } },
  { fields: /^glwitch3/, from: 4000, proof: { event: 'glwitch3' } },
  { fields: /^gl/, from: 385, proof: { event: 'glwater1' } },
  { fields: /^gn/, ...GALBADIA },
  { fields: /^gp/, from: 427, proof: { event: 'gpgmn1' } },
  { fields: /^gd/, from: 454, proof: { event: 'gdsand3' } },
  { fields: /^gm/, from: 457, proof: { event: 'gmtika1' } },
  { fields: /^fh/, from: 643, proof: { event: 'fhpara11' } },
  { fields: /^gf/, from: 750, proof: { entrance: 'gfvill24' } },
  { fields: /^(cr|tv)/, ...GARDEN },
  { fields: /^gg/, from: 893, proof: { event: 'ggback1' } },
  { fields: /^el/, from: 1700, proof: { event: 'elview2' } },
  { fields: /^e[dm]/, ...ESTHAR },
  {
    fields: /^ec(cway(1[34]|[2-4]2)|enter3|iway1[34]|mview2|\w+\da)$/,
    ...LUNAR_CRY,
  },
  { fields: /^ec/, from: 2300, proof: { event: 'emlabo1' } },
  { fields: /^e[ef]/, ...LUNAR_CRY },
  { fields: /^rg/, from: 3007, proof: { event: 'rgroad3' } },
  { fields: /^(dd|sd)/, ...RAGNAROK },
  { fields: /^eb/, from: 3800, proof: { entrance: 'ebinto1' } },
  { fields: /^fe/, from: 4050, proof: { event: 'fehall1' } },
];

/** The fields that have a draw point before their battles, or that have no battles. */
export const DRAW_POINT_RULES: FieldRule[] = [
  { fields: /^bg(book_2|gate_2)$/, ...START },
  { fields: /^bc/, from: 45, proof: { event: 'bcport_2' } },
  { fields: /^gg(?!back1$)/, from: 320, proof: { event: 'ggview1' } },
  { fields: /^tg/, from: 750, proof: { entrance: 'tgview1' } },
  { fields: /^tm/, from: 750, proof: { entrance: 'tmdome1' } },
  { fields: /^eh/, from: 900, proof: { entrance: 'ehenter2' } },
  { fields: /^se/, from: 1350, proof: { entrance: 'sefront1' } },
  { fields: /^ss/, from: 2504, proof: { event: 'ssblock1' } },
  { fields: /^ff/, from: 4020, proof: { event: 'ffbrdg1' } },
];

export const REGION_RULES: RegionRule[] = [
  { regions: [0], ...START },
  { regions: [1, 2, 3, 4, 6, 19], ...GALBADIA },
  { regions: [7, 8, 9, 17], ...GARDEN },
  { regions: [10, 11, 12, 13], ...ESTHAR },
  { regions: [14, 15, 18], ...RAGNAROK },
];

const ofBattle = new Map(
  BATTLE_RULES.flatMap(({ battles, from }) => battles.map((id) => [id, from])),
);

function fieldStart(name: string): number {
  const rule = FIELD_RULES.find(({ fields }) => fields.test(name));
  if (!rule) throw new Error(`The field ${name} has battles but no rule`);
  return rule.from;
}

function regionStart(region: number): number {
  const rule = REGION_RULES.find(({ regions }) => regions.includes(region));
  if (!rule) throw new Error(`The region ${region} has battles but no rule`);
  return rule.from;
}

function* battles(): Generator<[encounter: number, from: number]> {
  const names = new Map(
    Object.entries(fields).map(([id, { name }]) => [Number(id), name]),
  );
  for (const { encounter, field } of fieldRewards.battles)
    if (encounter !== null)
      yield [
        encounter,
        ofBattle.get(encounter) ?? fieldStart(names.get(field) ?? ''),
      ];
  for (const { name, randomEncounters } of Object.values(fields))
    for (const encounter of randomEncounters)
      yield [encounter, fieldStart(name)];
  for (const { region, encounters, afterLunarCry } of world.encounters) {
    for (const encounter of encounters) yield [encounter, regionStart(region)];
    for (const encounter of afterLunarCry?.encounters ?? [])
      yield [encounter, LUNAR_CRY.from];
  }
  for (const { encounter, region } of world.scriptBattles)
    if (region !== null)
      yield [encounter, ofBattle.get(encounter) ?? regionStart(region)];
  for (const encounter of OTHER_BATTLES)
    yield [encounter, ofBattle.get(encounter) ?? 0];
}

/** The battles that do not occur at one point of the story: the player can find them from that point. */
const OPEN_BATTLES: { battles: number[]; reason: string }[] = [
  { battles: [189], reason: 'the player can go to the tomb later' },
  { battles: [236, 237], reason: 'random battles in the ruins of Centra' },
];

export interface BattleStory {
  /** The first story value with the battle. */
  from: number;
  isOpen?: true;
}

/** When the player can fight in a battle. */
export function battleStory(battle: number): BattleStory {
  const values = [...battles()].flatMap(([id, from]) =>
    id === battle ? [from] : [],
  );
  if (!values.length) throw new Error(`The battle ${battle} has no place`);
  const isOpen = OPEN_BATTLES.some(({ battles }) => battles.includes(battle));
  return { from: Math.min(...values), ...(isOpen && { isOpen }) };
}

const LAST_DISC = 4;

type StoryPeriod = [from: number, until?: number];

interface DrawPoint {
  spell: number;
  world: { region: number; place: number } | null;
  fields: { field: number }[];
}

/** The discs do not prove that the player can get to these places on foot, before the Garden can travel. */
const isFar = (region: number, place: number) =>
  region === WINHILL_REGION || /^(Isla|Archip)/.test(names.places[place]);
const WINHILL_REGION = 6;

/** The parts of the story with a draw point. A field is only on some discs. */
function* drawPointPeriods({
  world: place,
  fields: places,
}: DrawPoint): Generator<StoryPeriod> {
  if (place) {
    const from = regionStart(place.region);
    yield [
      isFar(place.region, place.place) ? Math.max(from, GARDEN.from) : from,
    ];
  }
  for (const { field } of places) {
    const { name, discs } = (
      fields as Record<string, { name: string; discs: number[] }>
    )[field];
    const rule = DRAW_POINT_RULES.find(({ fields }) => fields.test(name));
    const next = DISC_STORY.find(({ disc }) => disc > Math.max(...discs));
    const from = rule?.from ?? fieldStart(name);
    yield next ? [from, next.first] : [from];
  }
}

/** The parts of the story in which a draw point gives each spell. */
export function drawPointSpells(): Record<string, StoryPeriod[]> {
  const found: Record<string, StoryPeriod[]> = {};
  for (const point of Object.values(drawPoints) as DrawPoint[]) {
    const spell = SPELL_KEYS[point.spell - 1];
    found[spell] = [...(found[spell] ?? []), ...drawPointPeriods(point)];
  }
  return Object.fromEntries(
    Object.entries(found).map(([spell, all]) => [spell, joined(all)]),
  );
}

/** Join the parts that touch. */
function joined(periods: StoryPeriod[]): StoryPeriod[] {
  const parts: StoryPeriod[] = [];
  for (const [from, until] of periods.sort(([a], [b]) => a - b)) {
    const last = parts.at(-1);
    const end = last?.[1];
    if (!last || (end !== undefined && end < from))
      parts.push(until === undefined ? [from] : [from, until]);
    else if (end !== undefined)
      parts[parts.length - 1] =
        until === undefined ? [last[0]] : [last[0], Math.max(end, until)];
  }
  return parts;
}

/**
 * The enemies of the scripted battles that the player can meet several times. The scripts prove it:
 * they start a battle again, or they start several battles with a usual enemy.
 */
export const REPEATED_ENEMIES: { enemy: number; reason: string }[] = [
  { enemy: 92, reason: 'it follows the party until the party destroys it' },
  { enemy: 89, reason: 'it comes back if its pair is not the next defeated' },
  { enemy: 97, reason: 'it comes back if its pair is not the next defeated' },
  { enemy: 98, reason: 'it comes back if its pair is not the next defeated' },
  { enemy: 111, reason: 'it comes back if its pair is not the next defeated' },
  { enemy: 69, reason: 'a usual enemy in nine battles in the Garden' },
  { enemy: 143, reason: 'a usual enemy in two battles in the missile base' },
];

const CASTLE = 'the path to the last battle does not go through its field';
const PLACE = 'the story does not go to its place';
/** The bosses that the player can miss. In the scripts, no story value comes after their battles. */
export const OPTIONAL_BOSSES: { enemies: number[]; reason: string }[] = [
  { enemies: [11, 12, 30, 38, 94, 109, 110, 130, 132, 133], reason: CASTLE },
  { enemies: [114], reason: 'a bell in the castle starts its battle' },
  { enemies: [62, 63, 67, 70, 84, 90], reason: PLACE },
  { enemies: [65], reason: 'the player must speak to it' },
  { enemies: [66], reason: 'the player must use the lamp' },
  { enemies: [60, 118], reason: 'a rare battle on the world map' },
  /** The random battles have it, but it joins later and the player cannot select it at the start. */
  { enemies: [83], reason: 'it comes after many battles with Tonberry' },
];

/** A boss has battles that occur one time. A story enemy has several, only in parts of the story. */
export type EncounterType = 'boss' | 'optional' | 'story';

const enemiesOf = (battles: number[]) =>
  battles.flatMap((id) =>
    (encounters as Record<string, Encounter>)[id].enemies.map(
      ({ enemy }) => enemy,
    ),
  );

/** The type of each enemy that the player cannot always find in a random battle. */
export function encounterType(enemy: number): EncounterType | undefined {
  if (OPTIONAL_BOSSES.some(({ enemies }) => enemies.includes(enemy)))
    return 'optional';
  if (ALWAYS_RANDOM.has(enemy)) return undefined;
  const isRepeated = REPEATED_ENEMIES.some((entry) => entry.enemy === enemy);
  return isRepeated || RANDOM.has(enemy) ? 'story' : 'boss';
}

/** The enemies of the random battles of some fields and of the world map. */
function randomEnemies(isIncluded: (discs: number[]) => boolean): Set<number> {
  const random = [
    ...Object.values(fields)
      .filter(({ discs }) => isIncluded(discs))
      .flatMap(({ randomEncounters }) => randomEncounters),
    ...world.encounters.flatMap(({ encounters: usual, afterLunarCry }) => [
      ...usual,
      ...(afterLunarCry?.encounters ?? []),
    ]),
  ];
  return new Set(enemiesOf(random));
}

const RANDOM = randomEnemies(() => true);
/** The last disc does not have the fields that the story closes. */
const ALWAYS_RANDOM = randomEnemies((discs) => discs.includes(LAST_DISC));

export type Appearance = [from: number, levelCode: number];

/** The first story value of each level code of each enemy. */
export function appearances(): Map<number, Appearance[]> {
  const found = new Map<number, Map<number, number>>();
  for (const [encounter, from] of battles()) {
    const { enemies } = (encounters as Record<string, Encounter>)[encounter];
    for (const { enemy, level } of enemies) {
      const codes = found.get(enemy) ?? new Map<number, number>();
      codes.set(level, Math.min(from, codes.get(level) ?? from));
      found.set(enemy, codes);
    }
  }
  return new Map(
    [...found].map(([enemy, codes]) => [
      enemy,
      [...codes]
        .map(([code, from]): Appearance => [from, code])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    ]),
  );
}

const at = (from: number, event: string): Rule => ({ from, proof: { event } });
const DISC_2: Rule = { from: 395, proof: { disc: 2 } };
const DISC_3: Rule = { from: 901, proof: { disc: 3 } };
const DISC_4: Rule = { from: 3860, proof: { disc: 4 } };
const PRISON_END = at(454, 'gdsand3');

interface LastRule extends Rule {
  enemies: number[];
}

/**
 * The first story value at which the player cannot find an enemy again. The script of a battle sets it,
 * or the story leaves the place. The fields that have the enemy are not on the disc of a "disc" proof.
 */
export const LAST_RULES: LastRule[] = [
  { enemies: [61], ...at(28, 'bdifrit1') },
  { enemies: [73, 74, 91], ...at(120, 'doani4_2') },
  { enemies: [92], ...at(125, 'doan1_2') },
  { enemies: [34, 75], ...at(265, 'titrain1') },
  { enemies: [93], ...at(387, 'glwitch1') },
  { enemies: [85, 88], ...at(392, 'glyagu1') },
  { enemies: [134, 135], ...at(430, 'gpbigin3') },
  { enemies: [76], ...PRISON_END },
  { enemies: [64], ...at(474, 'gmcont1') },
  { enemies: [101], ...at(480, 'gmpark2') },
  { enemies: [143], ...at(483, 'gmpark1') },
  { enemies: [69], ...at(525, 'bgmdele2') },
  { enemies: [68, 77, 80, 81], ...at(612, 'bghoke_1') },
  { enemies: [102], ...at(650, 'fhtown23') },
  { enemies: [119, 120], ...at(760, 'bchtl1a') },
  { enemies: [86, 108], ...at(895, 'ggwitch2') },
  { enemies: [65, 87, 100, 129], ...DISC_3 },
  { enemies: [103, 104], ...at(1725, 'elstop1') },
  { enemies: [89, 97, 98, 111], ...at(3100, 'rgcock3') },
  { enemies: [136, 137], ...at(3802, 'ebinto1') },
  { enemies: [105, 106, 107], ...at(3810, 'ebinhi1a') },
  { enemies: [128], ...at(3855, 'ebcont1') },
  { enemies: [112, 113], ...DISC_4 },
  { enemies: [115, 116, 117], ...at(4050, 'fehall1') },
];

interface Period {
  enemies: number[];
  first: Rule;
  /** The first story value after the period. */
  last: Rule;
}

/**
 * The enemies that come back in several parts of the story. The scripts start (instruction 0x6b) and
 * stop (0x6c) the random battles of each place. The rest of the proofs are the scripted battles.
 */
export const PERIODS: Period[] = [
  /** The discs do not prove that the soldiers leave the mountain of Dollet after the mission. */
  {
    enemies: [71],
    first: at(65, 'dosea_2'),
    last: at(125, 'doan1_2'),
  },
  {
    enemies: [72],
    first: at(92, 'doopen_2'),
    last: at(125, 'doan1_2'),
  },
  {
    enemies: [71, 72],
    first: at(245, 'tiagit4'),
    last: at(290, 'tigate1'),
  },
  {
    enemies: [22, 26, 78, 79],
    first: at(290, 'tigate1'),
    last: GALBADIA,
  },
  { enemies: [1, 8, 72], first: at(427, 'gpgmn1'), last: PRISON_END },
  {
    enemies: [7, 71, 72],
    first: at(457, 'gmtika1'),
    last: at(483, 'gmpark1'),
  },
  {
    enemies: [7, 8, 71, 72],
    first: at(643, 'fhpara11'),
    last: at(651, 'fhtown24'),
  },
  { enemies: [71], first: GARDEN, last: at(760, 'bchtl1a') },
  {
    enemies: [1, 7, 71, 72],
    first: at(858, 'bgsido_4'),
    last: at(895, 'ggwitch2'),
  },
  /** A dream. Its only entrance from the present is open at 1750. */
  { enemies: [22, 26, 78, 79], first: ESTHAR, last: at(1900, 'embind2') },
  {
    enemies: [1, 7, 71, 72],
    first: at(2300, 'emlabo1'),
    last: at(2502, 'efbig1'),
  },
  {
    enemies: [1, 7, 71, 72],
    first: { from: 3800, proof: { entrance: 'ebinto1' } },
    last: DISC_4,
  },
];

/** The parts of the story with an enemy, or nothing if the player can always find it after the first one. */
export function periodsOf(
  enemy: number,
  first: number,
): [from: number, until: number][] | undefined {
  const several = PERIODS.filter(({ enemies }) => enemies.includes(enemy));
  if (several.length)
    return several.map(({ first, last }) => [first.from, last.from]);
  const end = LAST_RULES.find(({ enemies }) => enemies.includes(enemy));
  return end && [[first, end.from]];
}

export interface Party {
  rule: Rule;
  members: string;
}

/**
 * The members that can be together in a battle, from each story value to the next one. The scripts of
 * the fields in the proofs, or of the fields next to them, set the party or let the player select it.
 * A party without members has no battles, or only the ones in a dream.
 */
export const PARTIES: Party[] = [
  { rule: START, members: 'squall' },
  { rule: at(20, 'bdview1'), members: 'squall quistis' },
  { rule: at(33, 'bggate_1'), members: 'squall' },
  { rule: at(38, 'bghall_6'), members: 'squall zell seifer' },
  { rule: at(100, 'domt3_1'), members: 'squall zell' },
  { rule: at(110, 'doan1_1'), members: 'squall zell selphie' },
  { rule: at(142, 'bghall_1'), members: 'squall' },
  { rule: at(155, 'bgpaty_2'), members: 'squall quistis' },
  { rule: at(177, 'bgroad_9'), members: 'squall' },
  { rule: at(205, 'bggate_5'), members: 'squall zell selphie' },
  { rule: at(245, 'tiagit4'), members: 'squall zell selphie rinoa' },
  { rule: at(275, 'titv1'), members: 'squall zell selphie' },
  { rule: at(290, 'tigate1'), members: 'squall quistis zell selphie rinoa' },
  {
    rule: at(345, 'ggview2'),
    members: 'squall quistis zell selphie rinoa irvine',
  },
  { rule: at(357, 'glfurin4'), members: 'squall quistis zell selphie irvine' },
  { rule: at(385, 'glwater1'), members: 'squall irvine' },
  { rule: at(388, 'glclock1'), members: 'quistis zell selphie' },
  { rule: at(390, 'glgatei2'), members: 'squall rinoa irvine' },
  { rule: DISC_2, members: '' },
  { rule: at(421, 'gpcell1'), members: 'zell' },
  { rule: at(430, 'gpbigin3'), members: 'quistis zell selphie' },
  {
    rule: at(436, 'gpbig3'),
    members: 'squall quistis zell selphie rinoa irvine',
  },
  { rule: at(456, 'gmpark1'), members: 'quistis zell selphie rinoa irvine' },
  { rule: at(498, 'bggate_5'), members: 'squall quistis zell rinoa irvine' },
  { rule: at(575, 'bghall_5'), members: 'squall' },
  { rule: at(600, 'bgmast_4'), members: 'squall quistis zell rinoa irvine' },
  { rule: at(616, 'bg2f_3'), members: 'squall' },
  { rule: at(639, 'bgsido_5'), members: 'squall quistis zell rinoa irvine' },
  { rule: at(651, 'fhtown24'), members: 'squall' },
  { rule: GARDEN, members: 'squall quistis zell selphie rinoa irvine' },
  { rule: at(850, 'bgsido5a'), members: 'squall quistis selphie irvine' },
  { rule: at(860, 'bgsido_9'), members: 'quistis zell selphie rinoa irvine' },
  { rule: at(868, 'bgkote_4'), members: 'quistis zell selphie irvine' },
  { rule: at(874, 'bggate6a'), members: 'squall quistis selphie irvine' },
  { rule: at(886, 'bgsido_4'), members: 'squall' },
  {
    rule: at(893, 'ggback1'),
    members: 'squall quistis zell selphie rinoa irvine',
  },
  { rule: DISC_3, members: 'squall quistis zell selphie irvine' },
  {
    rule: at(1650, 'etsta1'),
    members: 'squall quistis zell selphie irvine edea',
  },
  { rule: at(2130, 'escont1'), members: 'quistis zell selphie irvine edea' },
  { rule: at(2502, 'efbig1'), members: '' },
  { rule: at(3007, 'rgroad3'), members: 'squall rinoa' },
  { rule: LUNAR_CRY, members: 'squall' },
  { rule: at(3167, 'rgcock2'), members: 'squall quistis zell selphie irvine' },
  {
    rule: at(3250, 'efpod1'),
    members: 'squall quistis zell selphie rinoa irvine',
  },
  { rule: at(3855, 'ebcont1'), members: 'squall quistis zell selphie irvine' },
  {
    rule: at(4000, 'glwitch3'),
    members: 'squall quistis zell selphie rinoa irvine',
  },
];
