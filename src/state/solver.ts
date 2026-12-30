import { batch, computed, effect, signal } from '@preact/signals';
import {
  BOARD_RULES,
  type BoardRule,
  countCards,
  type Owner,
  otherOwner,
} from '@/logic/arena';
import { playerOf, rulesOf, uniqueCardOf } from '@/logic/card-players';
import { cardsOfPlayer, isUnique } from '@/logic/cards';
import { matchFrom, type SeenMatch, seenCards } from '@/logic/match-import';
import {
  certainCardOf,
  deckOf,
  duelOf,
  HAND_SIZE,
  hasFixedAnswers,
  type Match,
  type Progress,
  type Solution,
  solveMatch,
} from '@/logic/solver';
import { type Goal, type Move, VICTORY_SCORE } from '@/logic/solver-engine';
import type { TradeRule } from '@/logic/trade-rules';
import { createArena, type HeldCard, type NumberedPlay } from './arena';
import { createWorkers } from './solver-workers';
import { isCardHidden, layout, revealSecret } from './store';

type Hand = readonly (number | null)[];
const EMPTY_HAND: Hand = Array.from({ length: HAND_SIZE }, () => null);
const CELL_COUNT = 9;

export const slotName = (owner: Owner, index: number) => `${owner}-${index}`;
const slotOf = (name: string) => {
  const [owner, index] = name.split('-');
  return { owner: owner as Owner, index: Number(index) };
};

export const hands = signal<Record<Owner, Hand>>({
  player: EMPTY_HAND,
  rival: EMPTY_HAND,
});
export const rivalPlayer = signal<number | null>(null);
export const playerPickerOpen = signal(false);
export const importOpen = signal(false);
export const starter = signal<Owner>('player');
/** The rule Open, which only changes how the selected player thinks. */
export const isOpen = signal(false);
export const tradeRule = signal<TradeRule>('one');
/** With the rule Diff, a higher score wins more cards. */
export const leastScore = signal(VICTORY_SCORE);
/** With the rule Direct, the card of the rival that the user wants to win. */
export const wantedCard = signal<number | null>(null);

/** On a phone, the match has these steps, in the order of the game. */
export const SOLVER_STEPS = ['rules', 'cards', 'opponent', 'play'] as const;
export type SolverStep = (typeof SOLVER_STEPS)[number];
export const solverStep = signal<SolverStep>('rules');
/** On a phone, the list of cards for the play of the rival. */
export const rivalListOpen = signal(false);
export const goToStep = (step: SolverStep) =>
  batch(() => {
    match.cancelCard();
    match.nextOwner.value = step === 'cards' ? 'player' : 'rival';
    solverStep.value = step;
    rivalListOpen.value = false;
  });

/** Brings back the match before the rematch, until the first play of the new one. */
export const undoRematch = signal<(() => void) | null>(null);

const keepValue = <T>(kept: { value: T }) => {
  const { value } = kept;
  return () => {
    kept.value = value;
  };
};

const setSlot = (owner: Owner, index: number, id: number | null) => {
  hands.value = {
    ...hands.value,
    [owner]: hands.value[owner].map((entry, other) =>
      other === index ? id : entry,
    ),
  };
};

/** A unique card can be only in one hand, and only one time. */
export const canAdd = (id: number, except?: string) =>
  !isUnique(id) ||
  !(['player', 'rival'] as const).some((owner) =>
    hands.value[owner].some(
      (entry, index) => entry === id && slotName(owner, index) !== except,
    ),
  );

const isFree = (owner: Owner, index: number) =>
  hands.value[owner][index] !== null && !playedSlots.value[owner][index];

/** The rival can play a card that the user did not know. */
export const canPlay = ({ id, owner, slot }: Omit<HeldCard, 'from'>) => {
  if (owner !== turn.value) return false;
  if (slot) return true;
  const hand = hands.value[owner];
  if (hand.some((entry, index) => entry === id && isFree(owner, index)))
    return true;
  return owner === 'rival' && hand.includes(null) && canAdd(id);
};

const onPlay = ({ id, owner, slot }: HeldCard) => {
  undoRematch.value = null;
  if (slot) return;
  const hand = hands.value[owner];
  if (hand.some((entry, index) => entry === id && isFree(owner, index))) return;
  setSlot(owner, hand.indexOf(null), id);
};

const onDrop = ({ id, slot }: HeldCard, target: string) => {
  if (target !== 'out') return putCard(id, target, slot);
  if (slot) removeFromHand(slot);
};

export const match = createArena({ match: { canPlay, onPlay, onDrop } });

const cardsOnBoard = computed(
  () => match.board.value.filter(({ card }) => card).length,
);
export const hasStarted = computed(() => cardsOnBoard.value > 0);
/** Who plays now. Null at the end of the match. */
export const turn = computed((): Owner | null => {
  if (cardsOnBoard.value === CELL_COUNT) return null;
  return cardsOnBoard.value % 2 ? otherOwner(starter.value) : starter.value;
});

/** The places of the hands whose card is on the board. */
export const playedSlots = computed((): Record<Owner, boolean[]> => {
  const slotsOf = (owner: Owner) => {
    const played = match.board.value.flatMap(({ card }) =>
      card?.playedBy === owner ? card.id : [],
    );
    return hands.value[owner].map((id) => {
      const place = id === null ? -1 : played.indexOf(id);
      if (place >= 0) played.splice(place, 1);
      return place >= 0;
    });
  };
  return { player: slotsOf('player'), rival: slotsOf('rival') };
});

export const putCard = (id: number, target: string, from?: string) =>
  batch(() => {
    const { owner, index } = slotOf(target);
    if (playedSlots.value[owner][index] || !canAdd(id, from)) return;
    const replaced = hands.value[owner][index];
    if (from) {
      const source = slotOf(from);
      setSlot(source.owner, source.index, replaced);
    }
    setSlot(owner, index, id);
  });
/** The card goes to the first empty place of the hand. */
export const addToHand = (owner: Owner, id: number) => {
  const index = hands.value[owner].indexOf(null);
  if (index >= 0) putCard(id, slotName(owner, index));
};
export const removeFromHand = (slot: string) => {
  const { owner, index } = slotOf(slot);
  if (!playedSlots.value[owner][index]) setSlot(owner, index, null);
};

const isBoardRule = (rule: string): rule is BoardRule =>
  (BOARD_RULES as readonly string[]).includes(rule);
export const selectPlayer = (number: number | null) =>
  batch(() => {
    const previous =
      rivalPlayer.value && certainCardOf(playerOf(rivalPlayer.value));
    rivalPlayer.value = number;
    if (previous) {
      const index = hands.value.rival.indexOf(previous);
      if (index >= 0) removeFromHand(slotName('rival', index));
    }
    if (number === null) return;
    const player = playerOf(number);
    match.boardRules.value = new Set(rulesOf(player).filter(isBoardRule));
    isOpen.value = rulesOf(player).includes('open');
    const card = certainCardOf(player);
    if (card !== undefined) addToHand('rival', card);
  });

export const canEmptyHand = (owner: Owner) =>
  hands.value[owner].some((_, index) => isFree(owner, index));
/** The cards on the board stay in the match. */
export const emptyHand = (owner: Owner) =>
  batch(() => {
    match.cancelCard();
    hands.value = {
      ...hands.value,
      [owner]: hands.value[owner].map((id, index) =>
        isFree(owner, index) ? null : id,
      ),
    };
  });

/** A new match against a player. The user keeps the hand, and the match against the same player continues. */
export const startMatchAgainst = (number: number) => {
  if (number === rivalPlayer.value) return;
  batch(() => {
    match.clearCards();
    emptyHand('rival');
    selectPlayer(number);
    undoRematch.value = null;
    goToStep('rules');
  });
};

/** A new match with the same player, the same rules and the same hand of the user. */
export const rematch = () =>
  batch(() => {
    const undoBoard = match.keep();
    const undoOthers = [
      keepValue(hands),
      keepValue(rivalPlayer),
      keepValue(starter),
      keepValue(isOpen),
      keepValue(tradeRule),
      keepValue(leastScore),
      keepValue(wantedCard),
    ];
    match.clearCards();
    emptyHand('rival');
    goToStep('rules');
    undoRematch.value = () =>
      batch(() => {
        undoBoard();
        for (const undo of undoOthers) undo();
        undoRematch.value = null;
        goToStep('play');
      });
  });

/** Replaces the match. The picture does not show the rules or the player, so they stay. */
export const importMatch = (seen: SeenMatch) => {
  const player = rivalPlayer.value;
  const imported = matchFrom(
    seen,
    player === null ? undefined : certainCardOf(playerOf(player)),
  );
  if (!imported) return;
  batch(() => {
    emptyHands();
    match.loadBoard(imported.board);
    if (imported.board.some(({ element }) => element))
      match.setBoardRule('elemental', true);
    if (seen.hands.rival.length)
      isOpen.value = !seen.hands.rival.includes(null);
    hands.value = imported.hands;
    starter.value = imported.starter;
    // The user already saw these cards in the game.
    for (const id of seenCards(seen))
      if (isCardHidden(id)) revealSecret('card', id);
    undoRematch.value = null;
    goToStep('play');
  });
};

/** The selected player does not have the card, but it can win it from the user. */
export const isOutOfDeck = (id: number) => {
  if (match.nextOwner.value === 'player' || rivalPlayer.value === null)
    return false;
  const player = playerOf(rivalPlayer.value);
  return (
    uniqueCardOf(player) !== id &&
    !cardsOfPlayer(player).some((card) => card.id === id)
  );
};

export const emptyHands = () =>
  batch(() => {
    match.clearCards();
    hands.value = { player: EMPTY_HAND, rival: EMPTY_HAND };
  });

/** The place of the wanted card in the hand of the rival. */
export const wantedSlot = computed(() => {
  if (tradeRule.value !== 'direct' || wantedCard.value === null) return null;
  const index = hands.value.rival.indexOf(wantedCard.value);
  return index < 0 ? null : index;
});

/** With One and All, each victory gives the same, so they need no special goal. */
export const goal = computed((): Goal | undefined => {
  if (tradeRule.value === 'diff' && leastScore.value > VICTORY_SCORE)
    return { score: leastScore.value };
  if (tradeRule.value !== 'direct') return undefined;
  const played = playedSlots.value.rival;
  const slot = wantedSlot.value;
  const isWantedPlayed = slot !== null && played[slot];
  const cells = match.board.value.flatMap(({ card }, cell) =>
    card?.playedBy === 'player' ||
    (isWantedPlayed && card?.id === wantedCard.value)
      ? cell
      : [],
  );
  if (slot === null || isWantedPlayed)
    return { score: VICTORY_SCORE, kept: { cells } };
  const rivalCard = hands.value.rival.filter(
    (id, index) => id !== null && !played[index] && index < slot,
  ).length;
  return { score: VICTORY_SCORE, kept: { cells, rivalCard } };
});

/** The question for the solver. Null: the hand of the user is not complete, or the match is over. */
const question = computed((): Match | null => {
  const { player, rival } = hands.value;
  if (player.includes(null) || turn.value === null) return null;
  const left = (owner: Owner) =>
    hands.value[owner].filter(
      (id, index): id is number =>
        id !== null && !playedSlots.value[owner][index],
    );
  const rules = match.boardRules.value;
  const taken = [...player, ...rival].filter((id) => id !== null);
  const opponent =
    rivalPlayer.value === null ? undefined : playerOf(rivalPlayer.value);
  return {
    ...deckOf(opponent, taken),
    ...(opponent && {
      duel: duelOf(
        opponent,
        player.filter((id) => id !== null),
        isOpen.value,
      ),
    }),
    rules: [...rules],
    elements: match.board.value.map(({ element }) =>
      rules.has('elemental') ? element : undefined,
    ),
    hand: left('player'),
    rivalHand: left('rival'),
    unknown: rival.filter((id) => id === null).length,
    board: match.board.value.flatMap(({ card }, cell) =>
      card ? { id: card.id, isUser: card.owner === 'player', cell } : [],
    ),
    isUserFirst: starter.value === 'player',
    goal: goal.value,
  };
});
/** A change that is not a change of the question does not start the solver again. */
const questionKey = computed(() => JSON.stringify(question.value));

/** The selected player can have different answers to the same position. */
export const isUnpredictable = computed(() => {
  const duel = question.value?.duel;
  return duel !== undefined && !hasFixedAnswers(duel);
});

export const solution = signal<Solution | null>(null);
export const hasFailed = signal(false);

export const isPaused = signal(false);
/** `left` is an estimate, in seconds. */
export const progress = signal<(Progress & { left: number }) | null>(null);

/** The cards of a hand in the order of the solver, which does not know the played ones. */
export const slotOfPlay = (card: number, owner: Owner = 'player') =>
  hands.value[owner]
    .map((_, index) => index)
    .filter((index) => !playedSlots.value[owner][index])[card];

/** The next plays, if the solver knows all the answers of the rival. */
const certainPlays = computed(() =>
  (solution.value?.sequence ?? []).flatMap(({ card, cell, isUser }, index) => {
    const owner: Owner = isUser ? 'player' : 'rival';
    const slot = slotOfPlay(card, owner);
    const id = hands.value[owner][slot] ?? null;
    return id === null ? [] : [{ cell, id, number: index + 1, owner, slot }];
  }),
);
/** The next plays of the user in the best way. It is empty if the rival plays now. */
const bestSteps = computed((): Move[] | null => {
  if (turn.value === 'rival') return [];
  const { isRough, ways = [] } = solution.value ?? {};
  if (isRough || !ways.length) return null;
  return ways[0].steps.map(({ card, cell }) => ({ card, cell }));
});
const stepsKey = computed(() => JSON.stringify(bestSteps.value));
/** The answers of the rival to `bestSteps`, until it can make different plays. */
const answers = signal<{ key: string; moves: Move[] } | null>(null);

/** The best way, with the plays of the rival that the solver knows. */
const likelyPlays = computed(() => {
  const steps = bestSteps.value;
  if (!steps) return [];
  const known =
    answers.value?.key === stepsKey.value ? answers.value.moves : [];
  const isRivalFirst = turn.value === 'rival';
  const playOf = ({ card, cell }: Move, owner: Owner, index: number) => {
    const slot = slotOfPlay(card, owner);
    const id = hands.value[owner][slot] ?? null;
    const isSecond = owner === 'rival' && !isRivalFirst;
    const number = 2 * index + (isSecond ? 2 : 1);
    const canChange = index > known.length;
    return id === null ? [] : [{ cell, id, number, owner, slot, canChange }];
  };
  const plays = [
    ...steps.flatMap((step, index) => playOf(step, 'player', index)),
    ...known.flatMap((move, index) => playOf(move, 'rival', index)),
  ];
  if (layout.value === 'phone') return plays;
  return known.length ? plays.filter(({ canChange }) => !canChange) : [];
});
const nextPlays = computed(
  (): (NumberedPlay & {
    cell: number;
    slot: number;
  })[] => (certainPlays.value.length ? certainPlays.value : likelyPlays.value),
);
/** The place of a card of a hand in the sequence of plays, from 1. */
export const playNumberOf = (owner: Owner, index: number) =>
  nextPlays.value.find((play) => play.owner === owner && play.slot === index)
    ?.number;

/** The page calculates the solution only while the user sees it. */
export const startSolver = () => {
  const workers = createWorkers();
  let current = 0;
  let wasPaused = false;
  /** The question after the workers left the previous one. */
  const askedMatch = signal<Match | null>(null);
  const stop = effect(() => {
    const key = questionKey.value;
    const number = ++current;
    workers.cancel();
    batch(() => {
      solution.value = null;
      answers.value = null;
      progress.value = null;
      isPaused.value = false;
      hasFailed.value = false;
      match.hint.value = null;
    });
    const asked = JSON.parse(key) as Match | null;
    askedMatch.value = asked;
    if (!asked) return;
    const onSolution = (next: Solution) => {
      if (number !== current) return;
      batch(() => {
        solution.value = next;
        match.hint.value = next.ways[0]?.move.cell ?? null;
        if (next.isFinal) progress.value = null;
      });
    };
    let time = 0;
    let last = performance.now();
    const onProgress = (next: Progress) => {
      if (number !== current) return;
      // The time of a pause does not count.
      const now = performance.now();
      if (!wasPaused) time += now - last;
      last = now;
      wasPaused = isPaused.peek();
      const left = (time * (next.total - next.done)) / next.played / 1000;
      progress.value = { ...next, left };
    };
    solveMatch(asked, workers.run, onSolution, {
      onProgress,
      hasLargeJobs: workers.hasGpu,
    }).catch(() => {
      if (number === current) hasFailed.value = true;
    });
  });
  const stopAnswers = effect(() => {
    const match = askedMatch.value;
    const key = stepsKey.value;
    const steps = JSON.parse(key) as Move[] | null;
    if (!match || !steps || certainPlays.value.length) return;
    const number = current;
    workers.run({ kind: 'answers', match, steps }).then(
      (moves) => {
        if (number === current && stepsKey.value === key)
          answers.value = { key, moves };
      },
      // Without the answers, the board shows only the plays of the user.
      () => {},
    );
  });
  const stopNumbers = effect(() => {
    match.nextPlays.value = new Map(
      nextPlays.value.map((play) => [play.cell, play]),
    );
  });
  const stopPause = isPaused.subscribe((value) => {
    if (value) wasPaused = true;
    workers.pause(value);
  });
  return () => {
    current++;
    stop();
    stopPause();
    stopAnswers();
    workers.close();
    solution.value = null;
    stopNumbers();
    match.hint.value = null;
  };
};

/** Puts the card of the best way on the board. */
export const playWay = ({ card, cell }: { card: number; cell: number }) => {
  const index = slotOfPlay(card);
  const id = hands.value.player[index];
  if (id === null) return;
  match.holdCard({
    id,
    owner: 'player',
    from: null,
    slot: slotName('player', index),
  });
  match.placeCard(cell);
};

/** The player who starts plays five cards, and the other one keeps a card in the hand. */
const finalScore = computed(
  () =>
    countCards(match.board.value, 'player') +
    (starter.value === 'rival' ? 1 : 0),
);
export const winner = computed(() => {
  if (turn.value !== null) return null;
  const mine = finalScore.value;
  if (mine === HAND_SIZE) return 'draw' as const;
  return mine > HAND_SIZE ? ('player' as const) : ('rival' as const);
});

/** Null: the match is not over, or a victory is the goal. */
export const isGoalReached = computed(() => {
  if (turn.value !== null || !goal.value) return null;
  const { kept, score } = goal.value;
  if (finalScore.value < score) return false;
  // A card that stays in the hand of the rival is not captured.
  return (
    kept?.rivalCard === undefined &&
    (kept?.cells ?? []).every(
      (cell) => match.board.value[cell].card?.owner === 'player',
    )
  );
});

export const resetSolver = () =>
  batch(() => {
    match.restart();
    hands.value = { player: EMPTY_HAND, rival: EMPTY_HAND };
    rivalPlayer.value = null;
    playerPickerOpen.value = false;
    importOpen.value = false;
    starter.value = 'player';
    isOpen.value = false;
    tradeRule.value = 'one';
    leastScore.value = VICTORY_SCORE;
    wantedCard.value = null;
    solverStep.value = 'rules';
    rivalListOpen.value = false;
    undoRematch.value = null;
  });
