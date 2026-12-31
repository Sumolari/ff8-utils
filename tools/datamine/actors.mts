// Find the characters and the objects of the fields with a shop, a gift or a card player, and their position on the picture.
import { DEBUG_FIELD, DISC_STORY } from './access.mts';
import { mainCharacters, readCharacters } from './characters.mts';
import { Disc, type DiscSource, LANGUAGE_OF_REGION } from './disc.mts';
import { type FieldData, loadFields, type Script, scripts } from './field.mts';
import {
  byEntity,
  middle,
  operandsIn,
  readView,
  SET_LINE,
  SET_POSITION,
  type Vector,
} from './field-scenes.mts';
import { decoderOf } from './japanese-text.mts';
import { modelFile } from './models.mts';
import { GIVE_CARD, GIVE_ITEM, OPEN_SHOP, PLAY_CARDS } from './sources.mts';
import { PUSH } from './story.mts';
import { nameWords, ROOT_FILE } from './tables.mts';
import type { Decode } from './text.mts';

const SET_MODEL = 0x2b;
/** The other models are the objects. The site has portraits of the main characters, but not when they play cards. */
const PERSON = /^p/;
const MAIN_CHARACTER = /^d/;

export interface Actor {
  entity: number;
  model?: string;
  /** The positions that the scripts give, on the picture of the field. */
  marks: [x: number, y: number][];
  shops?: number[];
  items?: number[];
  cards?: number[];
  /** The decks with which the character plays cards. */
  decks?: number[];
  /** The name before the most of its messages. Only for the card players. */
  name?: string;
  /** The rules of the card game with which it plays, as a place in the list of regions. */
  region?: number;
}

const unique = <T,>(values: T[]) => [
  ...new Map(values.map((value) => [JSON.stringify(value), value])).values(),
];

const LABEL = 0x05;
const PUSH_VARIABLE = 0x0a;
const POP_VARIABLE = 0x0b;
const REQUESTS = [0x14, 0x15, 0x16];
const FIRST_RULES_VARIABLE = 272;
const REGION_COUNT = 8;
const CURRENT_RULES_VARIABLE = 292;

/**
 * Each field with players has one method for each region, which copies the rules of the region to the ones of
 * the next game. Return the region of each of these methods, by label.
 */
function regionMethods(all: Script[]) {
  return new Map(
    all.flatMap(({ code: [label, from, to] }) => {
      const region = (from?.argument ?? 0) - FIRST_RULES_VARIABLE;
      const isCopy =
        label?.opcode === LABEL &&
        from?.opcode === PUSH_VARIABLE &&
        to?.opcode === POP_VARIABLE &&
        to.argument === CURRENT_RULES_VARIABLE;
      return isCopy && region >= 0 && region < REGION_COUNT
        ? [[label.argument, region] as const]
        : [];
    }),
  );
}

/** The other operands are often variables, but the deck is always a fixed number. */
const DECK_POSITION = 7;
const decksOf = (own: Script[]) =>
  unique(
    own.flatMap(({ code }) =>
      code.flatMap(({ opcode }, i) =>
        opcode === PLAY_CARDS
          ? [code[i - DECK_POSITION].argument as number]
          : [],
      ),
    ),
  );

function regionOf(own: Script[], methods: ReturnType<typeof regionMethods>) {
  const requested = own.flatMap(({ code }) =>
    code.flatMap(({ opcode }, i) => {
      const region = methods.get(code[i - 1]?.argument ?? null);
      return REQUESTS.includes(opcode) && region !== undefined ? [region] : [];
    }),
  );
  return requested[0];
}

/** The position of the number of the message, counted back from each instruction that shows a message. */
const MESSAGES = new Map([
  [0x64, 3],
  [0x65, 3],
  [0x6f, 7],
]);
/** How a message starts when a person speaks: "Name —Text", "Name (new line) Text" or "Name (new line) “Text”". */
const SPEAKER = {
  es: /^([^—\n]+?)\s*—/,
  fr: /^([^\n.!?…:]{2,40})\n/,
  de: /^([^“\n]+?)\s*\n“/,
  en: /^([^“\n]+?)\s*\n“/,
  it: /^([^“\n]+?)\s*\n“/,
  ja: /^([^「\n]+?)\s*\n?「/,
};
interface Dialogue {
  speaker: RegExp;
  decode: Decode;
}

/** The messages start with the name of the person that speaks, if the game gives one. */
function speakerOf(
  own: Script[],
  texts: Buffer,
  words: string[],
  { speaker, decode }: Dialogue,
) {
  const count = texts.length ? texts.readUInt32LE(0) / 4 : 0;
  const speakers = own.flatMap(({ code }) =>
    code.flatMap(({ opcode }, i) => {
      const push = code[i - (MESSAGES.get(opcode) ?? 0)];
      const message = push?.argument ?? count;
      if (!MESSAGES.has(opcode) || push.opcode !== PUSH || message >= count)
        return [];
      const text = decode(texts, texts.readUInt32LE(4 * message), words);
      return speaker.exec(text.trim())?.[1] ?? [];
    }),
  );
  const amounts = Map.groupBy(speakers, (name) => name);
  return [...amounts].sort(([, a], [, b]) => b.length - a.length)[0]?.[0];
}

function actorsOf(
  { parts }: FieldData,
  models: { name: string }[],
  words: string[],
  dialogue: Dialogue,
): Actor[] {
  const view = readView(parts);
  if (!view) return [];
  const methods = regionMethods(scripts(parts.jsm));
  const all = byEntity(scripts(parts.jsm)).map((own): Actor => {
    const first = (opcode: number) =>
      unique(operandsIn(own, opcode, 1).map(([value]) => value));
    const model = own
      .flatMap(({ code }) => code)
      .find(({ opcode }) => opcode === SET_MODEL)?.argument;
    const shops = first(OPEN_SHOP);
    const items = unique(operandsIn(own, GIVE_ITEM, 2).map(([, item]) => item));
    const cards = first(GIVE_CARD);
    const decks = decksOf(own);
    const region = regionOf(own, methods);
    const places = [
      ...operandsIn(own, SET_POSITION, 3),
      ...operandsIn(own, SET_LINE, 6).map((line) =>
        middle([line.slice(0, 3), line.slice(3)] as [Vector, Vector]),
      ),
    ];
    const marks = places
      .map((place) => view.markOf(place as Vector))
      .filter(({ isBehind }) => !isBehind)
      .map(({ x, y }): [number, number] => [x, y]);
    return {
      entity: own[0].entity,
      ...(typeof model === 'number' && { model: models[model]?.name }),
      marks: unique(marks),
      ...(shops.length && { shops }),
      ...(items.length && { items }),
      ...(cards.length && { cards }),
      ...(decks.length && { decks }),
      ...(decks.length && { name: speakerOf(own, parts.msd, words, dialogue) }),
      ...(region !== undefined && { region }),
    };
  });
  const hasSource = ({ shops, items, cards }: Actor) =>
    Boolean(shops || items || cards);
  return all.some(hasSource)
    ? all.filter(
        (actor) => actor.marks.length || hasSource(actor) || actor.decks,
      )
    : all.filter(({ decks }) => decks);
}

/** The names of the card players, by the field and the entity of the script. */
export const cardPlayerNames = (actors: Map<number, Actor[]>) =>
  Object.fromEntries(
    [...actors].flatMap(([field, own]) =>
      own.flatMap(({ entity, name }) =>
        name ? [[`${field}-${entity}`, name]] : [],
      ),
    ),
  );

export function loadActors(source: DiscSource) {
  const actors = new Map<number, Actor[]>();
  const models = new Map<string, Buffer>();
  /** The people that do not give things or play cards. The same person can have a different model in each field. */
  const others = new Map<string, Buffer>();
  const known = new Set<number>();
  const decode = decoderOf(source);
  const dialogue = {
    speaker: SPEAKER[LANGUAGE_OF_REGION[source.region]],
    decode,
  };
  const words = nameWords(
    new Disc(source, 1).rootFile(ROOT_FILE.names),
    decode,
  );
  for (const { disc: number } of DISC_STORY) {
    const disc = new Disc(source, number);
    const mainFile = mainCharacters(disc);
    for (const [id, field] of loadFields(disc)) {
      if (known.has(id) || DEBUG_FIELD.test(field.name)) continue;
      known.add(id);
      const file = disc.read(...field.characters);
      const characters = readCharacters(file, mainFile);
      const own = actorsOf(field, characters, words, dialogue);
      if (!own.length) continue;
      actors.set(id, own);
      const givers = own.filter(({ items, cards }) => items || cards);
      // A script without a character gives the item in the name of a different one.
      const isUnknown = givers.some(
        ({ model, marks }) => !model && !marks.length,
      );
      const players = own.filter(({ decks }) => decks);
      const shown = players.concat(givers);
      for (const { name, model } of characters) {
        const isIn = (actors: Actor[]) =>
          actors.some((actor) => actor.model === name);
        const isPerson = PERSON.test(name);
        const isNeeded = isPerson
          ? isUnknown || isIn(shown)
          : MAIN_CHARACTER.test(name) && isIn(players);
        if (!isNeeded && !(isPerson && isIn(own))) continue;
        const group = isNeeded ? models : others;
        if (group.has(name)) continue;
        const found = model();
        if (found) group.set(name, modelFile(found));
      }
    }
  }
  return { actors, models: new Map([...others, ...models]) };
}
