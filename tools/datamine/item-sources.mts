// The shops, and the characters and places that give an item. The scripts of the discs prove the entries:
// the tests compare them with the output of extract.mts. The texts are descriptions of the dialogues.
import type { StoryPeriod } from './places.mts';

export interface Text {
  en: string;
  es: string;
}

/** The menu number of the shops that improve weapons. The lower numbers have a stock of items. */
export const FIRST_WEAPON_SHOP = 32;

export interface ShopSource {
  id: string;
  /** The number that the script gives to the menu. */
  shop: number;
  field: number;
  name: Text;
  /** A short name for the table of all the shops. Without it, the area of the shop. */
  column?: Text;
  /** Without it, the shop is open while the player can go to its zone. */
  periods?: StoryPeriod[];
  note?: Text;
}

const SHOP: Text = { en: 'Shop', es: 'Tienda' };
const JUNK_SHOP: Text = { en: 'Junk shop', es: 'Mejora de armas' };
const PETS: Text = { en: 'Pet shop', es: 'Tienda de mascotas' };
const JOKER: Text = { en: "Joker's shop", es: 'Tienda de Jóker' };
const JOKER_STORY: StoryPeriod = [498, 3860];

export const SHOPS: ShopSource[] = [
  { id: 'balamb', shop: 1, field: 127, name: SHOP },
  { id: 'balamb-weapons', shop: 32, field: 102, name: JUNK_SHOP },
  { id: 'dollet', shop: 2, field: 345, name: SHOP },
  { id: 'dollet-weapons', shop: 33, field: 345, name: JUNK_SHOP },
  { id: 'timber', shop: 3, field: 922, name: SHOP },
  {
    id: 'timber-pets',
    shop: 0,
    field: 919,
    name: PETS,
    column: { en: 'Timber, pets', es: 'Timber, mascotas' },
  },
  { id: 'timber-weapons', shop: 34, field: 916, name: JUNK_SHOP },
  { id: 'deling', shop: 4, field: 742, name: SHOP },
  { id: 'deling-weapons', shop: 35, field: 742, name: JUNK_SHOP },
  {
    id: 'desert-prison',
    shop: 16,
    field: 965,
    name: { en: 'Shop in a cell', es: 'Tienda en una celda' },
    column: { en: 'Prison and Joker', es: 'Prisión y Jóker' },
  },
  {
    id: 'training-center',
    shop: 16,
    field: 217,
    name: JOKER,
    periods: [JOKER_STORY],
    note: {
      en: 'Joker is not always there. If you do not see him, go out and come back.',
      es: 'Jóker no siempre está. Si no lo ves, sal y vuelve a entrar.',
    },
  },
  { id: 'fishermans-horizon', shop: 6, field: 615, name: SHOP },
  { id: 'fishermans-horizon-weapons', shop: 37, field: 631, name: JUNK_SHOP },
  { id: 'winhill', shop: 5, field: 666, name: SHOP },
  {
    id: 'winhill-dream',
    shop: 13,
    field: 665,
    name: {
      en: "Shop in Laguna's dream",
      es: 'Tienda en el sueño de Laguna',
    },
    column: { en: 'Winhill, dream', es: 'Winhill, sueño' },
    periods: [[618, 630]],
  },
  {
    id: 'esthar-pets',
    shop: 17,
    field: 431,
    name: { en: "Rinrin's Store, pets", es: 'Tienda de Rinrín, animales' },
    column: { en: 'Esthar, pets', es: 'Esthar, animales' },
  },
  {
    id: 'esthar-cloud',
    shop: 8,
    field: 431,
    name: { en: "Cloud's Shop", es: 'Tienda de Cloud' },
    column: { en: 'Esthar, Cloud', es: 'Esthar, Cloud' },
  },
  {
    id: 'esthar-johnny',
    shop: 19,
    field: 431,
    name: { en: "Johnny's Shop", es: 'Tienda de Johnny' },
    column: { en: 'Esthar, Johnny', es: 'Esthar, Johnny' },
  },
  {
    id: 'esthar-books',
    shop: 18,
    field: 431,
    name: { en: "Karen's Store, books", es: 'Tienda de Karen, librería' },
    column: { en: 'Esthar, books', es: 'Esthar, libros' },
  },
  { id: 'esthar-weapons', shop: 39, field: 431, name: JUNK_SHOP },
  {
    id: 'ragnarok',
    shop: 16,
    field: 841,
    name: JOKER,
    periods: [[4000]],
  },
  {
    id: 'ragnarok-weapons',
    shop: 32,
    field: 841,
    name: JUNK_SHOP,
    periods: [[4000]],
  },
];

/** Why one source has several items. */
export type Relation =
  /** The player gets all of them. */
  | 'all'
  /** Each time, the result is random. */
  | 'random'
  /** The player gets only one of them. */
  | 'one'
  /** Each part of the story has a different one. */
  | 'story';

export interface GiftItem {
  item: number;
  amount?: number;
  /** The game compares it with a random number from 0 to 255. */
  chance?: number;
  /** Only when it is different from the period of the gift. */
  periods?: StoryPeriod[];
  /** The player can get it only one time. Without it, the item is always available. */
  isOnce?: true;
}

export interface GiftSource {
  id: string;
  /** The field that gives the items. A gift of the map of the world has a zone. */
  field?: number;
  zone?: number;
  /** The other fields with the same gift. */
  copies?: number[];
  /** The number of the script with the position. Without it, the script that gives the item. */
  entity?: number;
  /** The position on the picture, if the scripts do not have a fixed one. */
  mark?: [x: number, y: number];
  /** A character with a portrait and without a 3D model in the fields. */
  character?: 'zell' | 'edea';
  /** Nobody gives the item: the player finds it. */
  isFound?: true;
  who: Text;
  how: Text;
  relation?: Relation;
  items: GiftItem[];
  /** The cards that the same source gives. */
  cards?: {
    card: number;
    chance?: number;
    amount?: number;
    isOnce?: boolean;
  }[];
  periods?: StoryPeriod[];
}

const RIOT: StoryPeriod[] = [[498, 575]];
const cardOnce = (card: number, amount?: number) => ({
  card,
  ...(amount && { amount }),
  isOnce: true,
});
const once = (item: number, amount?: number): GiftItem => ({
  item,
  ...(amount && { amount }),
  isOnce: true,
});
const always = (item: number, amount?: number): GiftItem => ({
  item,
  ...(amount && { amount }),
});
const MAGAZINE: Text = { en: 'A magazine', es: 'Una revista' };
const CAR_RENTAL: Text = {
  en: 'It comes with the car that you rent for 3,500 gil.',
  es: 'Viene con el coche que alquilas por 3.500 guiles.',
};
const LIGHT: Text = { en: 'A shining point', es: 'Un punto brillante' };
const EXAMINE: Text = {
  en: 'Examine the place.',
  es: 'Examina el lugar.',
};
const DOG: Text = { en: 'A dog with a bone', es: 'Un perro con un hueso' };
const DIG: Text = {
  en: 'Examine the bone and select “I am interested”.',
  es: 'Examina el hueso y elige «Me interesa».',
};
const FOREST: Text = { en: 'The chocobos', es: 'Los chocobos' };
const FIND_CHOCOBOS: Text = {
  en: 'Find all the chicobos of this forest. The chocobos give you the items that are hidden there.',
  es: 'Encuentra a todos los chocobitos de este bosque. Los chocobos te dan los objetos que están ocultos allí.',
};
const bone = (id: string, field: number, items: [number, number]) => ({
  id,
  field,
  who: DOG,
  how: DIG,
  relation: 'story' as const,
  items: [
    {
      ...once(items[0]),
      periods: [[65, 140] as StoryPeriod, [315, 900] as StoryPeriod],
    },
    { ...once(items[1]), periods: [[900, 3860] as StoryPeriod] },
  ],
});
const forest = (field: number, items: number[]): GiftSource => ({
  id: `chocobo-forest-${field}`,
  field,
  isFound: true,
  who: FOREST,
  how: FIND_CHOCOBOS,
  ...(items.length > 1 && { relation: 'all' }),
  items: items.map((item) => once(item)),
});

export const GIFTS: GiftSource[] = [
  {
    id: 'cid-gate',
    field: 162,
    who: { en: 'Headmaster Cid', es: 'El director Kramer' },
    how: {
      en: 'Talk to him before you leave for Timber.',
      es: 'Habla con él antes de salir hacia Timber.',
    },
    items: [once(168)],
    periods: [[205, 216]],
  },
  {
    id: 'cid-office',
    field: 251,
    who: { en: 'Headmaster Cid', es: 'El director Kramer' },
    how: {
      en: 'Talk to him in his office, if he did not give it to you at the gate.',
      es: 'Habla con él en su despacho, si no te la dio en el portal.',
    },
    items: [once(168)],
    periods: [[205, 518]],
  },
  {
    id: 'library-magazine',
    field: 145,
    copies: [147],
    isFound: true,
    who: {
      en: 'A shelf of the library',
      es: 'Una estantería de la biblioteca',
    },
    how: { en: 'Examine the shelf.', es: 'Examina la estantería.' },
    items: [once(195)],
  },
  {
    id: 'library-student',
    field: 146,
    who: { en: 'A shy student', es: 'Una estudiante tímida' },
    how: {
      en: 'Talk to her during the fight between the students. The members of your party decide the item.',
      es: 'Habla con ella durante la pelea entre los alumnos. El objeto depende de quién va en tu grupo.',
    },
    relation: 'one',
    items: [once(8), once(16)],
    periods: RIOT,
  },
  {
    id: 'cafeteria-student',
    field: 155,
    who: { en: 'A student', es: 'Una estudiante' },
    how: {
      en: 'Talk to her during the fight between the students.',
      es: 'Habla con ella durante la pelea entre los alumnos.',
    },
    items: [once(30)],
    periods: RIOT,
  },
  {
    id: 'hall-student',
    field: 163,
    who: { en: 'A student', es: 'Un estudiante' },
    how: {
      en: 'Talk to him near the training center, during the fight between the students.',
      es: 'Habla con él cerca de la zona de entrenamiento, durante la pelea entre los alumnos.',
    },
    items: [once(6)],
    periods: RIOT,
  },
  {
    id: 'infirmary',
    field: 179,
    who: { en: 'Dr. Kadowaki', es: 'La doctora Kadowaki' },
    how: {
      en: 'Talk to her during the fight between the students.',
      es: 'Habla con ella durante la pelea entre los alumnos.',
    },
    items: [once(9)],
    periods: RIOT,
  },
  {
    id: 'quad-student',
    field: 183,
    who: { en: 'A SeeD', es: 'Un Seed' },
    how: {
      en: 'Talk to him during the fight between the students.',
      es: 'Habla con él durante la pelea entre los alumnos.',
    },
    items: [once(5)],
    periods: RIOT,
  },
  {
    id: 'training-student',
    field: 214,
    who: { en: 'A SeeD', es: 'Una Seed' },
    how: {
      en: 'Help her in the fight, and then talk to her.',
      es: 'Ayúdala en la pelea y después habla con ella.',
    },
    items: [once(16)],
    periods: RIOT,
  },
  {
    id: 'garage-student',
    field: 220,
    who: { en: 'A SeeD', es: 'Un Seed' },
    how: {
      en: 'Help him in the fight, and then talk to him.',
      es: 'Ayúdalo en la pelea y después habla con él.',
    },
    items: [once(33)],
    periods: RIOT,
  },
  {
    id: 'training-magazine',
    field: 215,
    isFound: true,
    who: MAGAZINE,
    how: EXAMINE,
    items: [once(182)],
    periods: [[900, 3860]],
  },
  {
    id: 'dormitory-magazine',
    field: 245,
    copies: [246],
    isFound: true,
    who: { en: "Squall's new room", es: 'La nueva habitación de Squall' },
    how: EXAMINE,
    items: [once(179)],
  },
  {
    id: 'junior-classman',
    field: 140,
    who: { en: 'A junior classman', es: 'Un niño MG' },
    how: {
      en: 'Talk to him during the battle of the Gardens.',
      es: 'Habla con él durante la batalla de los jardines.',
    },
    items: [once(35)],
    periods: [[858, 870]],
  },
  {
    id: 'balamb-hotel',
    field: 108,
    isFound: true,
    who: { en: 'The table of the hotel', es: 'La mesa del hotel' },
    how: EXAMINE,
    items: [once(186)],
  },
  {
    id: 'zell-room',
    field: 116,
    character: 'zell',
    mark: [309, 152],
    isFound: true,
    who: { en: "Zell's room", es: 'La habitación de Zell' },
    how: {
      en: 'Go into the room with Zell in your party.',
      es: 'Entra en la habitación con Zell en tu grupo.',
    },
    items: [once(174)],
  },
  {
    id: 'balamb-cars',
    field: 106,
    who: {
      en: 'The clerk of the car rental',
      es: 'El dependiente de los coches',
    },
    how: CAR_RENTAL,
    items: [always(162)],
    periods: [[135, 3860]],
  },
  {
    id: 'dollet-cars',
    field: 317,
    who: { en: 'The clerk of the OK shop', es: 'La empleada de la tienda OK' },
    how: CAR_RENTAL,
    items: [always(162)],
  },
  {
    id: 'deling-cars',
    field: 750,
    who: {
      en: 'The clerk of the OK shop',
      es: 'El dependiente de la tienda OK',
    },
    how: CAR_RENTAL,
    items: [always(162)],
    periods: [[350, 3860]],
  },
  {
    id: 'esthar-cars',
    field: 422,
    isFound: true,
    who: {
      en: 'The car rental machine',
      es: 'La máquina de alquiler de coches',
    },
    how: CAR_RENTAL,
    items: [always(162)],
  },
  {
    id: 'train-magazine',
    field: 264,
    character: 'zell',
    who: { en: 'Zell', es: 'Zell' },
    how: {
      en: 'Talk to Zell in the cabin of the train.',
      es: 'Habla con Zell en el compartimento del tren.',
    },
    items: [once(189)],
  },
  bone('dollet-dog-square', 331, [1, 5]),
  bone('dollet-dog-street', 341, [12, 9]),
  bone('dollet-dog-alley', 343, [7, 6]),
  {
    id: 'garden-first-cards',
    field: 137,
    entity: 18,
    who: { en: 'A student', es: 'Un estudiante' },
    how: {
      en: 'Talk to him near the elevator. He does not like to play cards.',
      es: 'Habla con él cerca del ascensor. No le gusta jugar a las cartas.',
    },
    relation: 'all',
    items: [],
    cards: [0, 1, 3, 5, 6, 7, 9].map((card) => cardOnce(card)),
  },
  {
    id: 'dollet-pub-owner',
    field: 337,
    entity: 8,
    who: { en: 'The owner of the pub', es: 'El dueño del bar' },
    how: {
      en: 'Win a card game against him, and then talk to him in his private room. He gives you the cards only once.',
      es: 'Gánale una partida de cartas y después habla con él en su cuarto privado. Solo te da las cartas una vez.',
    },
    relation: 'all',
    items: [],
    cards: [
      cardOnce(0, 5),
      cardOnce(3, 4),
      cardOnce(12, 3),
      cardOnce(17, 2),
      cardOnce(30, 1),
    ],
  },
  {
    id: 'timber-pub-traveler',
    field: 912,
    entity: 14,
    who: { en: 'A drunk traveler', es: 'Un viajero borracho' },
    how: {
      en: 'Buy him the wine that he likes: he gives you the Forbidden Card. Or tell him that you found his Buel Card: he gives you the Tonberry Card, or the Funguar Card if you do not have his card any more.',
      es: 'Págale el vino que le gusta: te da la carta de Esqueleto. O confiesa que has encontrado su carta de Buel: te da la carta de Tomberi, o la de Fungo si ya no tienes la suya.',
    },
    relation: 'one',
    items: [],
    cards: [cardOnce(22), cardOnce(31), cardOnce(1)],
    periods: [[270, 285]],
  },
  {
    id: 'timber-robbery',
    field: 922,
    entity: 25,
    isFound: true,
    who: { en: 'A robbery in the street', es: 'Un robo en la calle' },
    how: {
      en: 'You see two men attack a traveler. Then you get the card.',
      es: 'Ves cómo unos hombres atacan a un viajero. Después recibes la carta.',
    },
    items: [],
    cards: [cardOnce(12)],
    periods: [[235, 285]],
  },
  {
    id: 'tomb-minotaur',
    field: 791,
    entity: 0,
    isFound: true,
    who: { en: 'Minotaur', es: 'Minotauro' },
    how: {
      en: 'Win the battle against the two brothers in the tomb.',
      es: 'Gana el combate contra los dos hermanos en la tumba.',
    },
    items: [],
    cards: [cardOnce(87)],
  },
  {
    id: 'dollet-pub',
    field: 337,
    isFound: true,
    who: { en: 'Between the magazines', es: 'Entre las revistas' },
    how: {
      en: 'Examine the magazines of the room at the back. The result is random.',
      es: 'Busca en las revistas del cuarto del fondo. El resultado es al azar.',
    },
    relation: 'random',
    items: [
      { item: 1, chance: 16 },
      { item: 7, chance: 16 },
      { item: 12, chance: 16 },
      { item: 11, chance: 16 },
      { ...once(196), chance: 8 },
    ],
    cards: [{ card: 0, chance: 8 }],
  },
  {
    id: 'timber-forest-fox',
    field: 910,
    entity: 8,
    mark: [251, 160],
    who: {
      en: 'The chief of the Forest Foxes',
      es: 'La jefa de los Zorros del Bosque',
    },
    how: {
      en: 'Talk to her before you leave Timber.',
      es: 'Habla con ella antes de salir de Timber.',
    },
    relation: 'all',
    items: [once(1), once(7), once(12), once(11), once(16)],
    periods: [[285, 290]],
  },
  {
    id: 'timber-nervous-boy',
    field: 917,
    who: { en: 'A nervous boy', es: 'Un chico nervioso' },
    how: {
      en: 'Talk to him with a woman in your party. He is not always in the street.',
      es: 'Habla con él con una mujer en tu grupo. No siempre está en la calle.',
    },
    items: [always(1)],
    periods: [[235, 285]],
  },
  {
    id: 'timber-journalist',
    field: 920,
    mark: [426, 294],
    who: { en: 'A young journalist', es: 'Un joven periodista' },
    how: {
      en: 'Tell him not to give up when you visit him after the escape of Edea. Then come back later.',
      es: 'Dile que debe perseverar cuando lo visites tras la huida de Edea. Después vuelve más tarde.',
    },
    items: [once(166)],
    periods: [[575, 3860]],
  },
  {
    id: 'forest-owls',
    field: 895,
    isFound: true,
    who: { en: 'The shelf of the train', es: 'El estante del tren' },
    how: EXAMINE,
    items: [once(190)],
  },
  {
    id: 'timber-maniacs',
    field: 908,
    isFound: true,
    who: { en: 'The magazines on the floor', es: 'Las revistas del suelo' },
    how: EXAMINE,
    items: [once(163)],
  },
  {
    id: 'galbadia-garden',
    field: 713,
    isFound: true,
    mark: [213, 215],
    who: { en: 'The arrival of Irvine', es: 'La llegada de Irvine' },
    how: {
      en: 'You get them when Irvine joins your party.',
      es: 'Las recibes cuando Irvine se une al grupo.',
    },
    items: [once(101, 20)],
    periods: [[345, 348]],
  },
  {
    id: 'deling-sewer',
    field: 764,
    isFound: true,
    who: MAGAZINE,
    how: EXAMINE,
    items: [once(180)],
  },
  {
    id: 'prison-mumba-cottage',
    field: 813,
    entity: 11,
    who: { en: 'A mumba', es: 'Un mumba' },
    how: {
      en: 'Talk to it during the escape.',
      es: 'Habla con él durante la huida.',
    },
    items: [once(35)],
  },
  {
    id: 'prison-mumba-rename',
    field: 813,
    entity: 12,
    who: { en: 'A mumba', es: 'Un mumba' },
    how: {
      en: 'Talk to it during the escape.',
      es: 'Habla con él durante la huida.',
    },
    items: [once(40)],
  },
  {
    id: 'prison-boxes',
    field: 965,
    entity: 10,
    isFound: true,
    who: { en: 'The boxes of the cells', es: 'Las cajas de las celdas' },
    how: {
      en: 'Examine the boxes. They are in the cells of different floors.',
      es: 'Examina las cajas. Están en las celdas de distintos pisos.',
    },
    relation: 'all',
    items: [once(34), once(33), once(166), once(170)],
  },
  {
    id: 'prison-magazine',
    field: 965,
    entity: 11,
    isFound: true,
    who: { en: 'The floor of a cell', es: 'El suelo de una celda' },
    how: EXAMINE,
    items: [once(184)],
  },
  {
    id: 'prison-player-200',
    field: 965,
    entity: 15,
    who: { en: 'A prisoner', es: 'Un preso' },
    how: {
      en: 'Win a card game against him. Each game costs 200 gil, and the prize is random.',
      es: 'Gánale una partida de cartas. Cada partida cuesta 200 guiles y el premio es al azar.',
    },
    relation: 'random',
    items: [
      { ...once(169), chance: 8 },
      { item: 1, chance: 129 },
      { item: 13, chance: 64 },
      { item: 16, chance: 32 },
      { item: 4, chance: 16 },
      { item: 26, chance: 8 },
      { item: 6, chance: 4 },
      { item: 54, chance: 3 },
    ],
  },
  {
    id: 'prison-player-500',
    field: 965,
    entity: 16,
    who: { en: 'A prisoner', es: 'Un preso' },
    how: {
      en: 'Win a card game against him. Each game costs 500 gil, and the prize is random.',
      es: 'Gánale una partida de cartas. Cada partida cuesta 500 guiles y el premio es al azar.',
    },
    relation: 'random',
    items: [
      { ...once(175), chance: 8 },
      { item: 1, chance: 129 },
      { item: 13, chance: 64 },
      { item: 16, chance: 32 },
      { item: 30, chance: 16 },
      { item: 27, chance: 8 },
      { item: 8, chance: 4 },
      { item: 31, chance: 3 },
    ],
  },
  {
    id: 'desert-car',
    field: 642,
    isFound: true,
    who: {
      en: 'The escape through the desert',
      es: 'La huida por el desierto',
    },
    how: {
      en: 'You get it during the escape from the prison.',
      es: 'Lo recibes durante la huida de la prisión.',
    },
    items: [once(162)],
  },
  {
    id: 'master-fisherman-factory',
    field: 613,
    who: { en: 'The master fisherman', es: 'El viejo pescador' },
    how: {
      en: 'Talk to him while he fishes.',
      es: 'Habla con él mientras pesca.',
    },
    items: [once(197)],
    periods: [[640, 655]],
  },
  {
    id: 'master-fisherman-hotel',
    field: 631,
    entity: 12,
    who: { en: 'The master fisherman', es: 'El viejo pescador' },
    how: {
      en: 'Accept his invitation at the factory, talk to him in the hotel and then in the residential area.',
      es: 'Acepta su invitación en la fábrica, habla con él en la posada y después en la zona residencial.',
    },
    items: [once(10)],
    periods: [[655, 659]],
  },
  {
    id: 'workshop',
    field: 617,
    entity: 11,
    who: { en: 'The man of the workshop', es: 'El hombre del taller' },
    how: {
      en: 'Fight the Galbadian officer in the workshop, and then talk to the man. The officer comes two times: first with Squall in your party, and then with Irvine.',
      es: 'Enfréntate al oficial de Galbadia en el taller y habla después con el hombre. El oficial va dos veces: primero con Squall en el grupo y después con Irvine.',
    },
    relation: 'story',
    items: [
      { ...once(8), periods: [[655, 659]] },
      { ...once(7), periods: [[659, 720]] },
    ],
  },
  {
    id: 'workshop-officer',
    field: 617,
    entity: 14,
    who: { en: 'A Galbadian officer', es: 'Un oficial de Galbadia' },
    how: {
      en: 'Defeat him with Irvine, and then talk to him.',
      es: 'Derrótalo con Irvine y después habla con él.',
    },
    relation: 'all',
    items: [once(106, 5), once(107, 5), once(108, 5)],
    periods: [[659, 720]],
  },
  {
    id: 'winhill-mansion',
    field: 664,
    who: { en: 'The owner of the mansion', es: 'El dueño de la residencia' },
    how: {
      en: 'Bring the four pieces of his vase.',
      es: 'Llévale los cuatro trozos de su jarrón.',
    },
    items: [once(26)],
  },
  {
    id: 'winhill-chocobo-greens',
    field: 668,
    entity: 16,
    isFound: true,
    who: { en: 'The road of the village', es: 'El camino del pueblo' },
    how: {
      en: 'Wait until a chicobo runs across and drops the item.',
      es: 'Espera a que un chocobito pase corriendo y deje caer el objeto.',
    },
    items: [once(30)],
  },
  {
    id: 'winhill-chocobo-pinion',
    field: 668,
    entity: 17,
    isFound: true,
    who: { en: 'The road of the village', es: 'El camino del pueblo' },
    how: {
      en: 'Wait until a chicobo runs across and drops the item.',
      es: 'Espera a que un chocobito pase corriendo y deje caer el objeto.',
    },
    items: [once(31)],
  },
  {
    id: 'trabia-garden',
    field: 886,
    isFound: true,
    who: MAGAZINE,
    how: EXAMINE,
    items: [once(183)],
  },
  {
    id: 'shumi-statue',
    field: 935,
    entity: 0,
    isFound: true,
    who: {
      en: 'The end of the statue quest',
      es: 'El final de la misión de la estatua',
    },
    how: {
      en: 'Do all the tasks of the statue of Laguna.',
      es: 'Completa todas las tareas de la estatua de Laguna.',
    },
    items: [once(31)],
  },
  {
    id: 'shumi-elder',
    field: 935,
    entity: 14,
    who: { en: 'The elder', es: 'El Venerable' },
    how: {
      en: 'Talk to him during the quest of the statue of Laguna.',
      es: 'Habla con él durante la misión de la estatua de Laguna.',
    },
    items: [once(53)],
  },
  {
    id: 'edea',
    field: 499,
    character: 'edea',
    who: { en: 'Edea', es: 'Edea' },
    how: {
      en: 'Ask her about the ship of the White SeeDs. She gives it to you again if you lose it.',
      es: 'Pregúntale por el buque de los Seeds blancos. Si la pierdes, te la da otra vez.',
    },
    items: [always(164)],
    periods: [[1350, 1450]],
  },
  {
    id: 'zone',
    field: 851,
    entity: 7,
    who: { en: 'Zone', es: 'Zone' },
    how: {
      en: 'Give him the magazine “Girl Next Door” and do not ask for money.',
      es: 'Dale la revista “Mil Novias” y no le pidas dinero.',
    },
    relation: 'all',
    items: [once(40)],
    cards: [cardOnce(83)],
  },
  forest(287, [24]),
  forest(288, [27]),
  forest(289, [22, 26]),
  forest(291, [28, 26, 29]),
  forest(292, [23, 28]),
  forest(293, [28, 27, 29]),
  {
    id: 'chocoboy',
    field: 287,
    entity: 14,
    copies: [288, 289, 291, 292, 293],
    who: { en: 'The Chocoboy', es: 'Chocopeque' },
    how: {
      en: 'Buy them from him for 600 gil each. In some forests he sells packs of 5 or 10.',
      es: 'Cómpraselas por 600 guiles cada una. En algunos bosques las vende en lotes de 5 o de 10.',
    },
    items: [always(30)],
  },
  {
    id: 'chocobo-sanctuary',
    field: 290,
    who: { en: 'A chicobo', es: 'Un chocobito' },
    how: {
      en: 'Talk to it again after it gives you its card. It takes 600 gil.',
      es: 'Habla con él otra vez después de que te dé su carta. Te quita 600 guiles.',
    },
    relation: 'all',
    items: [always(30)],
    cards: [cardOnce(81)],
  },
  {
    id: 'esthar-soldier',
    field: 408,
    who: { en: 'A thoughtful soldier', es: 'Un soldado pensativo' },
    how: {
      en: 'Talk first to the other soldier, and then to him.',
      es: 'Habla antes con el otro soldado y después con él.',
    },
    items: [once(187)],
  },
  {
    id: 'esthar-shops',
    field: 431,
    copies: [432],
    isFound: true,
    who: { en: 'The shopping center', es: 'El centro comercial' },
    how: {
      en: 'Select a shop in the menu. Sometimes you get a gift: Cloud, Johnny, Karen and Cheryl have different ones.',
      es: 'Elige una tienda en el menú. A veces recibes un regalo: Cloud, Johnny, Karen y Cheryl tienen uno distinto.',
    },
    relation: 'random',
    items: [
      once(3),
      { ...once(5), chance: 55 },
      { ...once(6), chance: 55 },
      { ...once(8), chance: 55 },
      { ...once(54), chance: 13 },
    ],
  },
  {
    id: 'odine-laboratory',
    field: 470,
    isFound: true,
    who: MAGAZINE,
    how: EXAMINE,
    items: [once(177)],
  },
  {
    id: 'presidential-palace',
    field: 533,
    isFound: true,
    mark: [129, 142],
    who: { en: 'The books of the president', es: 'Los libros del presidente' },
    how: {
      en: 'Talk to the assistant who has a break in the street, and then to the secretary of the president. Then examine the books.',
      es: 'Habla con el asistente que hace una pausa en la calle y después con la secretaria del presidente. Luego examina los libros.',
    },
    items: [once(198)],
  },
  {
    id: 'tears-point',
    field: 481,
    copies: [482, 483],
    isFound: true,
    who: {
      en: 'The entrance of Tears’ Point',
      es: 'La entrada de Tear’s Point',
    },
    how: EXAMINE,
    items: [once(167)],
  },
  ...(
    [
      ['excavation-pinion', 382, 383, 15, 31],
      ['excavation-generator', 382, 383, 16, 140],
      ['excavation-scroll', 391, 392, 12, 47],
      ['excavation-ring', 396, 397, 12, 176],
    ] as const
  ).map(
    ([id, field, copy, entity, item]): GiftSource => ({
      id,
      field,
      copies: [copy],
      entity,
      isFound: true,
      who: LIGHT,
      how: EXAMINE,
      items: [once(item)],
      periods: [[3800]],
    }),
  ),
  {
    id: 'excavation-magazine',
    field: 394,
    copies: [395],
    isFound: true,
    who: MAGAZINE,
    how: EXAMINE,
    items: [once(188)],
    periods: [[3800]],
  },
  {
    id: 'castle-moat',
    field: 591,
    isFound: true,
    who: LIGHT,
    how: EXAMINE,
    items: [once(54)],
  },
  {
    id: 'mordred-plains',
    zone: 38,
    isFound: true,
    who: { en: 'A hidden treasure', es: 'Un tesoro oculto' },
    how: {
      en: 'Find the four stones of the riddle of the Obel lake, and then examine this place on the world map.',
      es: 'Encuentra las cuatro piedras del enigma del lago Aubert y examina después este lugar del mapa del mundo.',
    },
    items: [once(99)],
  },
  {
    id: 'minde-island',
    zone: 49,
    isFound: true,
    who: { en: 'A hidden treasure', es: 'Un tesoro oculto' },
    how: {
      en: 'Follow the clues of the riddle of the Obel lake, and examine this place on the world map.',
      es: 'Sigue las pistas del enigma del lago Aubert y examina este lugar del mapa del mundo.',
    },
    items: [once(48)],
  },
];

/** The scripts give these items, but no part of the story has them. */
export const NOT_USED: { field: number; item: number; why: string }[] = [
  {
    field: 851,
    item: 163,
    why: 'the script takes it from the player',
  },
];
