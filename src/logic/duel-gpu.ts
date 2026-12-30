import { gamesOf, goalNumbers } from './duel-games';
import {
  createShader,
  GAIN_BIT,
  GAME,
  GAME_SIZE,
  groupsFor,
  type ShaderOptions,
  STATUS,
  TABLES,
  TABLES_SIZE,
} from './duel-shader';
import {
  type Duel,
  EMPTY_TALLY,
  type Job,
  type Match,
  randomOfGame,
  seedFrom,
  type Tally,
} from './solver';
import { createHands } from './solver-hands';

export type RaceJob = Extract<Job, { kind: 'race' }>;

const CELL_COUNT = 9;
const HAND_SIZE = 5;
const NUMBER_SIZE = 4;
const MOST_GAMES = 16_384;
const MOST_QUESTIONS = 32_768;
const QUESTION_SIZE = 2;
const KNOWN_SIZE = 3;
const ADDED_SIZE = 4;
const SLOTS = 2 ** 21;
const MOST_SLOTS = SLOTS * 0.75;
/** The place of a play that the shader examines now. */
const PENDING = 0xffffffff;
/** A choice asks about these numbers of hands, one after another, until one play is clearly better. */
const ROUNDS = [3, 7, 12, 17, 22, 27, 32];
const LEAST_HANDS = 3;
const CLEAR_LOSS = 0.8;
/** The page cannot draw during a batch, so a batch must be short. In milliseconds. */
const SHORT_BATCH = 60;
const LONG_BATCH = 130;
const VERY_LONG_BATCH = 400;
const LEAST_LOAD = 1 / 32;
/** The matches that WebAssembly plays again, because the drivers of some cards have defects. */
const CHECKS = 6;

const mix = (value: number) => {
  let result = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  result = Math.imul(result ^ (result >>> 13), 0xc2b2ae35);
  return (result ^ (result >>> 16)) >>> 0;
};
const byteAt = (numbers: Uint32Array, first: number, index: number) =>
  (numbers[first + (index >> 2)] >>> ((index & 3) * 8)) & 255;
const addByte = (
  numbers: Uint32Array,
  first: number,
  index: number,
  value: number,
) => {
  numbers[first + (index >> 2)] |= value << ((index & 3) * 8);
};
const bitsOf = (count: number) => (1 << count) - 1;

interface Race {
  job: RaceJob;
  handAt: ReturnType<typeof createHands>[number]['at'];
  sent: number;
  tally: Tally;
  resolve: (tally: Tally) => void;
  reject: (error: unknown) => void;
}
interface Game {
  race: Race;
  hand: number[];
  weight: number;
  seed: number;
  /** The numbers of a match that waited for a play of the user. */
  state?: Uint32Array;
}
interface Option {
  code: number;
  gain: number;
  wins: number;
  result: number;
}
interface Choice {
  high: number;
  low: number;
  position: Uint32Array;
  options: Option[];
  round: number;
  games: Game[];
}

const tablesOf = (match: Match, duel: Duel) => {
  const games = gamesOf(match, duel);
  const { bytesOf, changesOf, numbersOf, percentOf } = games;
  const tables = new Int32Array(TABLES_SIZE);
  const copy = (values: ArrayLike<number>, first: number, next: number) => {
    for (let index = 0; index < next - first; index++)
      tables[first + index] = values[index];
  };
  const { CHANGES, CONFIG, DEPTHS, HAND, LEVEL_CARDS } = TABLES;
  const { LEVEL_SIZES, OWN_HAND, POWERS, PROFILES, VALUES, WEIGHTS } = TABLES;
  copy(numbersOf('VALUES'), VALUES, CHANGES);
  copy(changesOf(), CHANGES, CHANGES + 110 * CELL_COUNT);
  copy(numbersOf('POWERS'), POWERS, WEIGHTS);
  copy(numbersOf('WEIGHTS'), WEIGHTS, DEPTHS);
  copy(bytesOf('DEPTHS'), DEPTHS, PROFILES);
  copy(numbersOf('PROFILES'), PROFILES, OWN_HAND);
  copy(bytesOf('OWN_HAND'), OWN_HAND, OWN_HAND + HAND_SIZE);
  copy(bytesOf('HAND'), HAND, HAND + HAND_SIZE);
  copy(bytesOf('LEVEL_SIZES'), LEVEL_SIZES, LEVEL_SIZES + match.levels.length);
  copy(
    bytesOf('LEVEL_CARDS'),
    LEVEL_CARDS,
    LEVEL_CARDS + 16 * match.levels.length,
  );
  const percent = Math.ceil((percentOf() / 100) * 2 ** 32);
  tables.set(
    [
      Number(duel.isOpen),
      match.levels.length,
      duel.profiles.length,
      match.hand.length,
      match.rivalHand.length,
      match.rivalHand.length + match.unknown,
      (match.unique?.id ?? -1) + 1,
      Math.min(PENDING, percent),
      goalNumbers(match).rivalCard + 1,
    ],
    CONFIG,
  );
  return { games, tables };
};

const optionsOf = (match: Match, duel: Duel, tables: Int32Array) => {
  const free = CELL_COUNT - match.board.length;
  const depths = duel.profiles.flatMap(([search]) =>
    Array.from({ length: free }, (_, index) => {
      const row = TABLES.DEPTHS + (search & 7) * CELL_COUNT;
      return Math.min(index + 1, tables[row + index]);
    }),
  );
  const { hasKept, score } = goalNumbers(match);
  const options: ShaderOptions = {
    depth: Math.max(1, ...depths),
    hasElements:
      match.rules.includes('elemental') && match.elements.some(Boolean),
    hasKept,
    hasPlus: match.rules.includes('plus'),
    hasPower: duel.profiles.some(
      ([, strategy]) => tables[TABLES.WEIGHTS + strategy * 8 + 4] !== 0,
    ),
    hasSame: match.rules.includes('same'),
    hasWall: match.rules.includes('sameWall'),
    isUserFirst: match.isUserFirst,
    score,
    slots: SLOTS,
  };
  return options;
};

/** The numbers of all the matches before the first play. */
const startOf = (match: Match) => {
  const start = new Uint32Array(GAME_SIZE);
  let filled = 0;
  let users = 0;
  for (const { cell, id, isUser } of match.board) {
    addByte(start, GAME.BOARD, cell, id);
    filled |= 1 << cell;
    if (isUser) users |= 1 << cell;
  }
  const rivals = match.rivalHand.length + match.unknown;
  start[GAME.POSITION] =
    filled |
    (users << 9) |
    (bitsOf(match.hand.length) << 18) |
    (bitsOf(rivals) << 23);
  start[GAME.KEY_LOW] = 1;
  start[GAME.PATH_SEED] = 7;
  start[GAME.STATUS] = STATUS.NEW;
  start[GAME.REQUIRED] = goalNumbers(match).required;
  return start;
};

/** What the user knows in a match: first the cards of the rival that the user saw. */
const choiceOf = (match: Match, state: Uint32Array): Choice => {
  const position = state.slice();
  const known = match.rivalHand.length;
  const places: number[] = [];
  for (let left = state[GAME.PLAYED]; left; left >>>= 4)
    places.unshift((left & 15) - 1);
  const others = places.filter((place) => place >= known);
  const seen = [
    ...match.rivalHand,
    ...others.map((place) => byteAt(state, GAME.RIVAL, place)),
  ];
  let left = bitsOf(known + match.unknown);
  for (const place of places)
    left &= ~(1 << (place < known ? place : known + others.indexOf(place)));
  position[GAME.POSITION] = (state[GAME.POSITION] & bitsOf(23)) | (left << 23);
  position.fill(0, GAME.RIVAL, GAME.RIVAL + 2);
  for (const [index, id] of seen.entries())
    addByte(position, GAME.RIVAL, index, id);
  position[GAME.SEEN] = seen.length;

  const options: Option[] = [];
  for (let cell = 0; cell < CELL_COUNT; cell++)
    for (let card = 0; card < HAND_SIZE; card++) {
      const isFree = !((state[GAME.POSITION] >> cell) & 1);
      const isInHand = (state[GAME.POSITION] >> (18 + card)) & 1;
      if (isFree && isInHand)
        options.push({
          code: card * CELL_COUNT + cell,
          gain: 0,
          wins: 0,
          result: 0,
        });
    }
  const { [GAME.KEY_HIGH]: high, [GAME.KEY_LOW]: low } = state;
  return { high, low, position, options, round: 0, games: [] };
};
const handsOf = ({ round }: Choice) => ({
  from: round ? ROUNDS[round - 1] + 1 : 1,
  to: ROUNDS[round],
});
/** Uses the results of a round. Returns the play, or null if it needs one more round. */
const advance = (choice: Choice): number | null => {
  const { from, to } = handsOf(choice);
  if (!choice.round) {
    for (const option of choice.options)
      option.gain = option.result >>> GAIN_BIT;
    choice.options.sort((a, b) => b.gain - a.gain);
  }
  for (let hand = from; hand <= to && choice.options.length > 1; hand++) {
    let most = 0;
    for (const option of choice.options) {
      option.wins += (option.result >>> (hand - from)) & 1;
      most = Math.max(most, option.wins);
    }
    if (hand < LEAST_HANDS) continue;
    const least = most - CLEAR_LOSS * Math.sqrt(hand);
    choice.options = choice.options.filter(({ wins }) => wins >= least);
  }
  choice.round++;
  if (choice.options.length > 1 && choice.round < ROUNDS.length) return null;
  return choice.options.reduce((a, b) => (b.wins > a.wins ? b : a)).code;
};

const createMemory = (device: GPUDevice) => {
  const { COPY_DST, COPY_SRC, MAP_READ, STORAGE, UNIFORM } = GPUBufferUsage;
  const create = (count: number, usage: number) =>
    device.createBuffer({ size: count * NUMBER_SIZE, usage });
  const input = STORAGE | COPY_DST;
  const buffers = {
    tables: create(TABLES_SIZE, input),
    games: create(MOST_GAMES * GAME_SIZE, input | COPY_SRC),
    known: create(SLOTS * KNOWN_SIZE, input),
    choices: create(MOST_QUESTIONS * GAME_SIZE, input),
    questions: create(MOST_QUESTIONS * QUESTION_SIZE, input | COPY_SRC),
    added: create(MOST_QUESTIONS * ADDED_SIZE, input),
    counts: create(4, UNIFORM | COPY_DST),
  };
  const results = create(
    MOST_GAMES * GAME_SIZE + MOST_QUESTIONS * QUESTION_SIZE,
    MAP_READ | COPY_DST,
  );
  const layout = device.createBindGroupLayout({
    entries: Object.keys(buffers).map((name, binding) => ({
      binding,
      visibility: GPUShaderStage.COMPUTE,
      buffer: {
        type:
          name === 'counts'
            ? 'uniform'
            : ['games', 'known', 'questions'].includes(name)
              ? 'storage'
              : 'read-only-storage',
      },
    })),
  });
  const group = device.createBindGroup({
    layout,
    entries: Object.values(buffers).map((buffer, binding) => ({
      binding,
      resource: { buffer },
    })),
  });
  return { ...buffers, results, layout, group };
};
type Memory = ReturnType<typeof createMemory>;

const createPipelines = async (
  device: GPUDevice,
  { layout }: Memory,
  options: ShaderOptions,
) => {
  const module = device.createShaderModule({ code: createShader(options) });
  const create = (entryPoint: string) =>
    device.createComputePipelineAsync({
      layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
      compute: { module, entryPoint },
    });
  const [playGames, tryPlays, addKnown] = await Promise.all([
    create('playGames'),
    create('tryPlays'),
    create('addKnown'),
  ]);
  return { playGames, tryPlays, addKnown };
};
type Pipelines = Awaited<ReturnType<typeof createPipelines>>;

/** The plays of the user for one match, in the same places as in the memory of the card. */
const createKnown = () => {
  let entries = new Uint32Array(SLOTS * KNOWN_SIZE);
  let used = 0;
  const slotOf = (high: number, low: number) => {
    let slot = mix(low ^ mix(high)) & (SLOTS - 1);
    for (;;) {
      const at = slot * KNOWN_SIZE;
      if (!entries[at + 2] || (entries[at] === high && entries[at + 1] === low))
        return slot;
      slot = (slot + 1) & (SLOTS - 1);
    }
  };
  const get = (high: number, low: number) =>
    entries[slotOf(high, low) * KNOWN_SIZE + 2];
  const set = (high: number, low: number, value: number) => {
    const slot = slotOf(high, low);
    if (!entries[slot * KNOWN_SIZE + 2]) used++;
    entries.set([high, low, value], slot * KNOWN_SIZE);
    return slot;
  };
  const clear = () => {
    entries = new Uint32Array(SLOTS * KNOWN_SIZE);
    used = 0;
  };
  return { get, set, clear, isFull: () => used > MOST_SLOTS };
};

/** Plays the matches of a race on the graphics card. */
export const createDuelGpu = async (
  adapter: GPUAdapter,
  mostTime = VERY_LONG_BATCH,
) => {
  const device = await adapter.requestDevice();
  const memory = createMemory(device);
  const pipelines = new Map<string, Promise<Pipelines>>();
  let failure: Error | null = null;
  device.onuncapturederror = ({ error }) => {
    failure ??= new Error(error.message);
  };
  device.lost.then(({ message }) => {
    failure ??= new Error(message);
  });

  let races: Race[] = [];
  /** The races with matches without a result. */
  const open = new Set<Race>();
  let session: Awaited<ReturnType<typeof createSession>> | null = null;
  let current = '';
  let isRunning = false;
  let load = 1 / 4;

  const createSession = async (match: Match) => {
    const { games, tables } = tablesOf(match, match.duel as Duel);
    const options = optionsOf(match, match.duel as Duel, tables);
    const key = JSON.stringify(options);
    const loading =
      pipelines.get(key) ?? createPipelines(device, memory, options);
    pipelines.set(key, loading);
    const { addKnown, playGames, tryPlays } = await loading;
    const start = startOf(match);
    const known = createKnown();
    const choices = new Map<number, Choice>();
    let waiting: Choice[] = [];
    let ready: Game[] = [];
    let added: number[] = [];
    let isNew = true;
    let checks = 0;

    const nextGame = (): Game | undefined => {
      const old = ready.pop();
      if (old) return old;
      const [race] = races;
      if (!race) return undefined;
      const { count, from } = race.job;
      const random = randomOfGame(from + race.sent);
      const { hand, weight } = race.handAt(from + race.sent, random);
      if (++race.sent === count) races.shift();
      return { race, hand, weight, seed: seedFrom(random) };
    };
    const writeGame = (states: Uint32Array, at: number, game: Game) => {
      states.set(game.state ?? start, at);
      if (game.state) return;
      const { move } = game.race.job;
      states[at + GAME.SEED] = game.seed;
      states[at + GAME.FIRST] = move
        ? move.card * CELL_COUNT + move.cell + 1
        : 0;
      for (const [index, id] of game.hand.entries())
        addByte(states, at + GAME.RIVAL, index, id);
    };
    const finish = ({ hand, race, seed, weight }: Game, isWon: boolean) => {
      const { job, tally } = race;
      if (checks < CHECKS) {
        checks++;
        games.setFirst(job.move);
        if (games.play(hand, seed) !== isWon)
          throw new Error('The graphics card gives different matches');
      }
      tally.games++;
      tally.weight += weight;
      tally.squares += weight ** 2;
      if (isWon) tally.wins += weight;
      if (tally.games < job.count) return;
      open.delete(race);
      race.resolve(tally);
    };
    /** The match waits for the play of the user in its position. */
    const wait = (game: Game, state: Uint32Array) => {
      state[GAME.STATUS] = 0;
      game.state = state;
      const { [GAME.KEY_HIGH]: high, [GAME.KEY_LOW]: low } = state;
      const value = known.get(high, low);
      if (value && value !== PENDING) return ready.push(game);
      const slot = value ? known.set(high, low, PENDING) : -1;
      let choice = choices.get(slot);
      if (!choice) {
        choice = choiceOf(match, state);
        choices.set(known.set(high, low, PENDING), choice);
        waiting.push(choice);
      }
      choice.games.push(game);
    };
    const decide = (choice: Choice, code: number) => {
      const { games: old, high, low } = choice;
      const slot = known.set(high, low, code + 1);
      choices.delete(slot);
      added.push(slot, high, low, code + 1);
      ready = ready.concat(old);
    };
    const forget = () => {
      known.clear();
      added = [];
      const old = [...choices.values()];
      choices.clear();
      for (const choice of old)
        choices.set(known.set(choice.high, choice.low, PENDING), choice);
    };

    /** Runs one batch. Returns false if there is no more work. */
    const step = async () => {
      const playing: Game[] = [];
      const mostGames = MOST_GAMES * load;
      const states = new Uint32Array(mostGames * GAME_SIZE);
      while (playing.length < mostGames) {
        const game = nextGame();
        if (!game) break;
        writeGame(states, playing.length * GAME_SIZE, game);
        playing.push(game);
      }
      const asked: Choice[] = [];
      const questions: number[] = [];
      const mostQuestions = MOST_QUESTIONS * load;
      for (const choice of waiting) {
        const count = questions.length / QUESTION_SIZE + choice.options.length;
        if (count > mostQuestions) break;
        const { from, to } = handsOf(choice);
        for (const { code } of choice.options)
          questions.push(asked.length, code | (from << 6) | (to << 12));
        asked.push(choice);
      }
      waiting = waiting.slice(asked.length);
      const gameCount = playing.length;
      const questionCount = questions.length / QUESTION_SIZE;
      if (!gameCount && !questionCount) return false;

      const { queue } = device;
      const encoder = device.createCommandEncoder();
      const pass = (pipeline: GPUComputePipeline, count: number) => {
        if (!count) return;
        const encoded = encoder.beginComputePass();
        encoded.setPipeline(pipeline);
        encoded.setBindGroup(0, memory.group);
        encoded.dispatchWorkgroups(groupsFor(count));
        encoded.end();
      };
      if (isNew) queue.writeBuffer(memory.tables, 0, tables);
      if (known.isFull()) {
        forget();
        isNew = true;
      }
      if (isNew) encoder.clearBuffer(memory.known);
      isNew = false;
      // A batch adds at most the choices of the previous one.
      const addedCount = added.length / ADDED_SIZE;
      const counts = [gameCount, questionCount, addedCount, 0];
      queue.writeBuffer(memory.counts, 0, new Uint32Array(counts));
      queue.writeBuffer(memory.games, 0, states, 0, gameCount * GAME_SIZE);
      queue.writeBuffer(memory.questions, 0, new Uint32Array(questions));
      queue.writeBuffer(memory.added, 0, new Uint32Array(added));
      const positions = new Uint32Array(asked.length * GAME_SIZE);
      for (const [index, { position }] of asked.entries())
        positions.set(position, index * GAME_SIZE);
      queue.writeBuffer(memory.choices, 0, positions);
      added = [];
      pass(addKnown, addedCount);
      pass(playGames, gameCount);
      pass(tryPlays, questionCount);
      const gamesSize = gameCount * GAME_SIZE * NUMBER_SIZE;
      const answersSize = questions.length * NUMBER_SIZE;
      const { results } = memory;
      if (gamesSize)
        encoder.copyBufferToBuffer(memory.games, 0, results, 0, gamesSize);
      if (answersSize)
        encoder.copyBufferToBuffer(
          memory.questions,
          0,
          results,
          gamesSize,
          answersSize,
        );
      const begin = performance.now();
      queue.submit([encoder.finish()]);
      await results.mapAsync(GPUMapMode.READ, 0, gamesSize + answersSize);
      const time = performance.now() - begin;
      const all = new Uint32Array(
        results.getMappedRange(0, gamesSize + answersSize),
      ).slice();
      results.unmap();
      if (failure) throw failure;
      if (time > mostTime && load === LEAST_LOAD)
        throw new Error('The graphics card is slow');
      if (time > LONG_BATCH) load = Math.max(LEAST_LOAD, load / 2);
      if (time < SHORT_BATCH) load = Math.min(1, load * 2);
      if (session !== own) return true;

      for (const [index, game] of playing.entries()) {
        const at = index * GAME_SIZE;
        const status = all[at + GAME.STATUS];
        if (status === STATUS.WITHOUT_CHOICE)
          wait(game, all.slice(at, at + GAME_SIZE));
        else finish(game, status === STATUS.WON);
      }
      let at = gameCount * GAME_SIZE;
      for (const choice of asked) {
        for (const option of choice.options) {
          option.result = all[at];
          at += QUESTION_SIZE;
        }
        const code = advance(choice);
        if (code === null) waiting.push(choice);
        else decide(choice, code);
      }
      return true;
    };
    const own = { step };
    return own;
  };

  const work = async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      while (races.length || open.size) {
        const [first] = open;
        const key = JSON.stringify(first.job.match);
        if (key !== current || !session) {
          current = key;
          session = null;
          session = await createSession(first.job.match);
          continue;
        }
        if (!(await session.step())) throw new Error('A match has no end');
      }
    } catch (error) {
      failure ??= error as Error;
      for (const { reject } of open) reject(failure);
      open.clear();
      races = [];
    }
    isRunning = false;
  };

  const run = (job: RaceJob) =>
    new Promise<Tally>((resolve, reject) => {
      if (failure) return reject(failure);
      const handAt = createHands(job.match)[job.group].at;
      const tally = { ...EMPTY_TALLY };
      const race = { job, handAt, sent: 0, tally, resolve, reject };
      races.push(race);
      open.add(race);
      work();
    });
  /** Forgets the old jobs. Their promises never end. */
  const cancel = () => {
    races = [];
    open.clear();
    session = null;
  };
  return { run, cancel };
};
