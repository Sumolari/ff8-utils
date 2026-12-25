// Find the characters and the objects of the fields with a shop or with an item, and their position on the picture.
import { DEBUG_FIELD, DISC_STORY } from './access.mts';
import { readCharacters } from './characters.mts';
import { Disc } from './disc.mts';
import { type FieldData, loadFields, scripts } from './field.mts';
import {
  byEntity,
  middle,
  operandsIn,
  readView,
  SET_LINE,
  SET_POSITION,
  type Vector,
} from './field-scenes.mts';
import { modelFile } from './models.mts';
import { GIVE_ITEM, OPEN_SHOP } from './sources.mts';

const SET_MODEL = 0x2b;
/** The other models are the objects and the main characters, whose files have no shape. */
const PERSON = /^p/;

export interface Actor {
  entity: number;
  model?: string;
  /** The positions that the scripts give, on the picture of the field. */
  marks: [x: number, y: number][];
  shops?: number[];
  items?: number[];
}

const unique = <T,>(values: T[]) => [
  ...new Map(values.map((value) => [JSON.stringify(value), value])).values(),
];

function actorsOf({ parts }: FieldData, models: { name: string }[]): Actor[] {
  const view = readView(parts);
  if (!view) return [];
  const all = byEntity(scripts(parts.jsm)).map((own): Actor => {
    const first = (opcode: number) =>
      unique(operandsIn(own, opcode, 1).map(([value]) => value));
    const model = own
      .flatMap(({ code }) => code)
      .find(({ opcode }) => opcode === SET_MODEL)?.argument;
    const shops = first(OPEN_SHOP);
    const items = unique(operandsIn(own, GIVE_ITEM, 2).map(([, item]) => item));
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
    };
  });
  return all.some(({ shops, items }) => shops || items)
    ? all.filter(({ marks, shops, items }) => marks.length || shops || items)
    : [];
}

export function loadActors(folder: string) {
  const actors = new Map<number, Actor[]>();
  const models = new Map<string, Buffer>();
  const known = new Set<number>();
  for (const { disc: number } of DISC_STORY) {
    const disc = new Disc(folder, number);
    for (const [id, field] of loadFields(disc)) {
      if (known.has(id) || DEBUG_FIELD.test(field.name)) continue;
      known.add(id);
      const file = disc.read(...field.characters);
      const characters = readCharacters(file);
      const own = actorsOf(field, characters);
      if (!own.length) continue;
      actors.set(id, own);
      const givers = own.filter(({ items }) => items);
      // A script without a character gives the item in the name of a different one.
      const isUnknown = givers.some(
        ({ model, marks }) => !model && !marks.length,
      );
      for (const { name, model } of characters) {
        const isGiver =
          isUnknown || givers.some((giver) => giver.model === name);
        if (!isGiver || !PERSON.test(name) || models.has(name)) continue;
        const found = model();
        if (found) models.set(name, modelFile(found));
      }
    }
  }
  return { actors, models };
}
