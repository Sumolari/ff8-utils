// Extract the data of Final Fantasy VIII (PlayStation) to JSON, glTF and PNG files.
// Usage: node extract.mts <folder with the .bin files> <output folder> [region of the data]
// The first region is Spain. The other ones need its files, because the tool writes only their differences.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Change } from '../../src/logic/patch.ts';
import {
  DISC_STORY,
  findAccess,
  loadAllFields,
  type Result,
} from './access.mts';
import { cardPlayerNames, loadActors } from './actors.mts';
import { cardShapes, cardSymbols } from './card-symbols.mts';
import { characterStats, weaponStats } from './character-stats.mts';
import { chocoboForests } from './chocobo-forests.mts';
import { chocoboRoutes } from './chocobo-routes.mts';
import {
  Disc,
  type DiscSource,
  LANGUAGE_OF_REGION,
  type Region,
  regionsIn,
  unlzs,
} from './disc.mts';
import { dataDifferences, OWN_FILES } from './editions.mts';
import { enemyScript } from './enemy-scripts.mts';
import { readWords } from './field.mts';
import { loadScenes } from './field-scenes.mts';
import {
  abilities,
  abilityTexts,
  doomtrainCall,
  firstAffinity,
  guardianForces,
  guardianForceTexts,
  spellAffinity,
} from './guardian-forces.mts';
import { cardBack, cardPictures, pngImage, portraits } from './images.mts';
import { decoderOf } from './japanese-text.mts';
import { modelFile, readModel, textureImage } from './models.mts';
import { randomBattleStory, usesGardenBattles } from './random-battles.mts';
import {
  buildSources,
  createEvent,
  EVENT_KINDS,
  type Events,
  FIRST_RARE_CARD,
  fieldEvents,
  RARE_CARD_DECK_OFFSET,
} from './sources.mts';
import {
  ANY,
  POP_WORD,
  PUSH,
  ranges,
  STORY_VARIABLE,
  type StoryRange,
} from './story.mts';
import { storyName } from './story-names.mts';
import { readSummon, SUMMONS } from './summons.mts';
import {
  battleFiles,
  CARD_COUNT,
  cardAi,
  cardNames,
  cardValues,
  drawPoints,
  enemyAttacks,
  FIRST_MONSTER_FILE,
  itemTexts,
  itemUses,
  junctions,
  kernelNames,
  MONSTER_COUNT,
  monster,
  nameWords,
  placeNames,
  ROOT_FILE,
  encounters as readEncounters,
  refinements as readRefinements,
  shops,
  weapons,
} from './tables.mts';
import { variableTests } from './variables.mts';
import { weaponPictures } from './weapons.mts';
import {
  ENTRANCE_FILE,
  entranceFields,
  loadWorld,
  PLACE_SECTION,
  REGION_SECTION,
  worldDrawPoints,
  worldEncounters,
  worldEntrances,
  worldItems,
  worldScriptBattles,
} from './world.mts';
import { areasOf, drawTerrain, MAP_WIDTH, mapEntrances } from './world-map.mts';

const POP_BYTE = 0x0b;
const WORLD_PHASE_VARIABLE = 266;

const byNumber = (a: number, b: number) => a - b;
const sortUnique = (values: Iterable<number>) =>
  [...new Set(values)].sort(byNumber);

/** Return the values that the scripts of a field give to a variable. */
function* assignments(results: Result[], pop: number, variable: number) {
  for (const { code, masks } of results) {
    for (const [index, story] of masks) {
      const { opcode, argument } = code[index];
      if (opcode === pop && argument === variable && index) {
        yield { ...code[index - 1], story };
      }
    }
  }
}

function analyseFields(
  source: DiscSource,
  entrances: ReturnType<typeof worldEntrances>,
) {
  const fields = loadAllFields(source);
  const { access, world } = findAccess(fields, entrances);
  const testFor = variableTests(fields, access);
  const out = new Map<number, unknown>();
  const randomEncounters = new Map<number, number[]>();
  const timeline = new Map<number, number[]>();
  const phases: unknown[] = [];
  const events = Object.fromEntries(
    EVENT_KINDS.map((kind) => [kind, [] as unknown[]]),
  );
  for (const [id, field] of [...fields].sort(([a], [b]) => a - b)) {
    const story = access.get(id);
    const everything = field.analyse(ANY);
    const results = story ? field.analyse(story) : everything;
    const found = fieldEvents(results);
    if (
      story &&
      [...found.events.values()].some(({ kind }) => kind === 'cardPlayers')
    ) {
      const test = testFor(id);
      const known = fieldEvents(field.analyseVariables(story, test), test);
      for (const [key, event] of found.events) {
        if (event.kind === 'cardPlayers') {
          found.events.set(key, {
            ...event,
            story: known.events.get(key)?.story ?? 0n,
          });
        }
      }
    }
    // An event without story values is in the scripts, but the analysis found no path to it.
    for (const [key, event] of fieldEvents(everything).events) {
      if (!found.events.has(key)) {
        found.events.set(key, { ...event, story: 0n });
      }
    }
    for (const event of found.events.values()) {
      const values = story && event.story ? ranges(event.story) : null;
      events[event.kind].push(createEvent(event, id, values));
    }
    const setsStory = sortUnique(
      [...assignments(results, POP_WORD, STORY_VARIABLE)]
        .filter(({ opcode }) => opcode === PUSH)
        .map(({ argument }) => argument ?? 0),
    );
    for (const value of setsStory) {
      timeline.set(value, [...(timeline.get(value) ?? []), id]);
    }
    for (const change of assignments(results, POP_BYTE, WORLD_PHASE_VARIABLE)) {
      phases.push({
        phase: change.argument,
        field: id,
        story: ranges(change.story),
      });
    }
    const hasBattles = field.parts.rat.subarray(0, 4).some(Boolean);
    randomEncounters.set(
      id,
      hasBattles ? sortUnique(readWords(field.parts.mrt, 0, 4)) : [],
    );
    out.set(id, {
      name: field.name,
      discs: field.discs,
      places: sortUnique(found.places),
      story: story ? ranges(story) : null,
      randomEncounters: randomEncounters.get(id),
      ...(hasBattles && {
        randomStory: ranges(randomBattleStory(everything)),
        ...(usesGardenBattles(everything) && { usesGardenBattles: true }),
      }),
      setsStory,
    });
  }
  return {
    fields: out,
    randomEncounters,
    phases,
    events: events as Events,
    worldStory: ranges(world) as StoryRange[],
    timeline: [...timeline]
      .sort(([a], [b]) => a - b)
      .map(([story, ids]) => ({
        story,
        disc: DISC_STORY.find(({ last }) => story <= last)?.disc,
        name: storyName(story),
        fields: ids,
      })),
  };
}

/** Write one entry on each line, so that a change is easy to see. */
function toLines(content: object): string {
  if (Array.isArray(content)) {
    return `[\n${content.map((value) => JSON.stringify(value)).join(',\n')}\n]\n`;
  }
  const entries =
    content instanceof Map ? [...content] : Object.entries(content);
  const lines = entries.map(
    ([key, value]) => `${JSON.stringify(String(key))}:${JSON.stringify(value)}`,
  );
  return `{\n${lines.join(',\n')}\n}\n`;
}

function modelFiles(monsterFiles: Buffer[]): Record<string, Buffer> {
  return Object.fromEntries(
    monsterFiles.flatMap((file, i) => {
      const model = readModel(file);
      return model
        ? [
            [`models/${i}.glb`, modelFile(model)],
            [`textures/${i}.png`, textureImage(model)],
          ]
        : [];
    }),
  );
}

/** The texts of the discs of one region. The position of a text is its ID. */
function gameNames(source: DiscSource) {
  const disc = new Disc(source, 1);
  const kernel = disc.rootFile(ROOT_FILE.kernel);
  const nameTexts = disc.rootFile(ROOT_FILE.names);
  const files = battleFiles(disc.rootFile(ROOT_FILE.battleCode));
  const decode = decoderOf(source);
  return {
    ...kernelNames(kernel, decode),
    ...itemTexts(kernel, nameTexts, decode),
    ...abilityTexts(kernel, nameTexts, decode),
    ...guardianForceTexts(
      kernel,
      nameTexts,
      disc.rootFile(ROOT_FILE.newGame),
      decode,
    ),
    cards: cardNames(disc.executable(), decode),
    places: placeNames(disc.rootFile(ROOT_FILE.placeTexts), nameTexts, decode),
    enemies: Array.from(
      { length: MONSTER_COUNT },
      (_, i) =>
        monster(disc.read(...files[FIRST_MONSTER_FILE + i]), decode)?.name ??
        '',
    ),
    words: nameWords(nameTexts, decode),
    cardPlayers: cardPlayerNames(loadActors(source).actors),
  };
}

/** Return the content of each file: data for a JSON file, or the bytes of a different type. */
export function extract(source: DiscSource): Record<string, object> {
  const disc = new Disc(source, 1);
  const executable = disc.executable();
  const kernel = disc.rootFile(ROOT_FILE.kernel);
  const newGame = disc.rootFile(ROOT_FILE.newGame);
  const menuCode = disc.rootFile(ROOT_FILE.menuCode);
  const { stock, price } = shops(menuCode);
  const uses = itemUses(disc.rootFile(ROOT_FILE.placeTexts));
  const cardGame = unlzs(disc.rootFile(ROOT_FILE.cardGame));
  const refinements = readRefinements(
    disc.extraFile ?? disc.rootFile(ROOT_FILE.menuData),
  );

  const worldSections = loadWorld(disc);
  const worldBattles = worldEncounters(worldSections);
  const entrances = worldEntrances(worldSections, disc.rootFile(ENTRANCE_FILE));
  const walkedEntrances = mapEntrances(
    disc,
    worldSections,
    entranceFields(disc.rootFile(ENTRANCE_FILE)),
  );
  const analysis = analyseFields(source, entrances);
  const scenes = loadScenes(source);
  const { actors, models } = loadActors(source);
  const terrain = drawTerrain(disc, worldSections);
  const { events, randomEncounters } = analysis;
  const decode = decoderOf(source);

  const files = battleFiles(disc.rootFile(ROOT_FILE.battleCode));
  const monsterFiles = Array.from({ length: MONSTER_COUNT }, (_, i) =>
    disc.read(...files[FIRST_MONSTER_FILE + i]),
  );
  const monsters = new Map(
    monsterFiles.flatMap((file, i) => {
      const found = monster(file, decode);
      return found ? [[i, found] as const] : [];
    }),
  );
  const scripts = new Map(
    monsterFiles.map((file, i) => [i, enemyScript(file, decode)]),
  );
  const encounters = readEncounters(disc.read(...files[0]), scripts);
  const onWorld = worldDrawPoints(worldSections);
  const points = new Map(
    [...drawPoints(executable)].map(([number, point]) => [
      number,
      {
        ...point,
        world: onWorld.get(number) ?? null,
        fields: events.drawPoints.filter(
          ({ drawPoint }) => drawPoint === number,
        ),
      },
    ]),
  );
  return {
    abilities: abilities(kernel),
    'character-stats': {
      characters: characterStats(kernel),
      weapons: weaponStats(kernel),
    },
    'guardian-forces': {
      guardianForces: guardianForces(kernel, newGame),
      spells: spellAffinity(kernel),
      characters: firstAffinity(newGame),
      doomtrain: doomtrainCall(disc.rootFile(ROOT_FILE.itemCode)),
      names: events.names,
    },
    refinements,
    items: kernelNames(kernel).items.map((_, id) => ({
      ...price(id),
      ...uses[id],
    })),
    shops: { stock, fields: events.shops },
    weapons: weapons(menuCode),
    actors,
    'draw-points': points,
    enemies: monsters,
    'enemy-attacks': enemyAttacks(kernel),
    'enemy-scripts': scripts,
    encounters: new Map(encounters.entries()),
    world: {
      encounters: worldBattles,
      scriptBattles: worldScriptBattles(worldSections),
      items: worldItems(worldSections),
      story: analysis.worldStory,
      phaseChanges: analysis.phases,
      entrances: entrances.map((entrance) => ({
        ...entrance,
        story: ranges(entrance.story),
      })),
    },
    'world-map': {
      places: areasOf(worldSections[PLACE_SECTION], terrain.land),
      regions: areasOf(worldSections[REGION_SECTION], terrain.land),
      entrances: walkedEntrances,
    },
    scenes: new Map(
      [...scenes].map(([name, { pixels, ...scene }]) => [name, scene]),
    ),
    fields: analysis.fields,
    'field-rewards': {
      items: events.items,
      cards: events.cards,
      spells: events.spells,
      battles: events.battles,
    },
    cards: cardValues(cardGame),
    'card-players': {
      players: events.cardPlayers,
      moves: events.cardMoves,
      rareCards: Array.from(
        { length: CARD_COUNT - FIRST_RARE_CARD },
        (_, i) => ({
          card: FIRST_RARE_CARD + i,
          deck: FIRST_RARE_CARD + i + RARE_CARD_DECK_OFFSET,
        }),
      ),
    },
    'card-ai': cardAi(cardGame),
    'chocobo-forests': chocoboForests(source),
    'chocobo-routes': chocoboRoutes(disc, walkedEntrances),
    'card-shapes': cardShapes(cardGame),
    junctions: junctions(kernel),
    sources: buildSources({
      points,
      monsters,
      scripts,
      refinements,
      stock,
      events,
      randomEncounters,
      worldBattles,
      encounters,
    }),
    timeline: analysis.timeline,
    ...modelFiles(monsterFiles),
    ...Object.fromEntries(
      Object.entries(SUMMONS).map(([name, summon]) => [
        `guardian-forces/${name}.glb`,
        modelFile(readSummon(disc, summon)),
      ]),
    ),
    ...portraits(disc),
    ...Object.fromEntries(
      [...models].map(([name, model]) => [`characters/${name}.glb`, model]),
    ),
    'pictures/cards.png': cardPictures(cardGame, CARD_COUNT),
    'pictures/card-back.png': cardBack(cardGame),
    'pictures/card-symbols.png': cardSymbols(cardGame),
    'pictures/weapons.png': weaponPictures((file) => disc.read(...files[file])),
    'pictures/world-map.png': pngImage(MAP_WIDTH, terrain.pixels),
    ...Object.fromEntries(
      [...scenes].map(([name, { width, pixels }]) => [
        `pictures/${name}.png`,
        pngImage(width, pixels),
      ]),
    ),
  };
}

const FIRST_REGION: Region = 'Spain';
const [folder, target, region = FIRST_REGION] = process.argv.slice(2);
if (!folder || !target || !(region in LANGUAGE_OF_REGION)) {
  throw new Error(
    `Usage: node extract.mts <folder with the .bin files> <output folder> [${Object.keys(LANGUAGE_OF_REGION).join('|')}]`,
  );
}
const write = (name: string, content: string | Buffer) => {
  const path = join(target, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
};

/** Writes the data of the Spanish discs, and the names of all the regions. */
function writeAll() {
  const names = regionsIn(folder).map((other) => [
    `names/${LANGUAGE_OF_REGION[other]}`,
    gameNames({ folder, region: other }),
  ]);
  const files: Record<string, object> = {
    ...extract({ folder, region: FIRST_REGION }),
    ...Object.fromEntries(names),
  };
  for (const [name, content] of Object.entries(files))
    if (Buffer.isBuffer(content)) write(name, content);
    else write(`${name}.json`, toLines(content));
}

/** Writes only what is different from the data of the Spanish discs, which must be in the output folder. */
function writeDifferences(region: Region) {
  const own = `editions/${LANGUAGE_OF_REGION[region]}`;
  rmSync(join(target, own), { recursive: true, force: true });
  const patches: Record<string, Change> = {};
  const ownFiles: string[] = [];
  for (const [name, content] of Object.entries(extract({ folder, region }))) {
    const isBinary = Buffer.isBuffer(content);
    const first = readFileSync(join(target, isBinary ? name : `${name}.json`));
    if (isBinary) {
      if (first.equals(content)) continue;
      write(`${own}/${name}`, content);
      ownFiles.push(name);
      continue;
    }
    const patch = dataDifferences(
      JSON.parse(first.toString()),
      JSON.parse(toLines(content)),
    );
    if (patch) patches[name] = patch;
  }
  write(`${own}.json`, toLines(patches));
  write(`${own}/${OWN_FILES}`, toLines(ownFiles.sort()));
}

if (region === FIRST_REGION) writeAll();
else writeDifferences(region as Region);
