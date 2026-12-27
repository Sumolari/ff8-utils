// The names of the story values that the output has. The texts of all the languages are in the folder texts.
import english from './texts/en.json' with { type: 'json' };
import spanish from './texts/es.json' with { type: 'json' };

const ENGLISH: Record<string, string> = english.events;
const SPANISH: Record<string, string> = spanish.events;

/** The scene has no clear dialogue: the name comes from the place and from the values near it. */
const UNCERTAIN = new Set([
  483, 525, 530, 532, 533, 536, 538, 563, 632, 774, 776, 778, 780, 784, 790,
  866, 892, 1715, 2120, 2125, 2506, 2512, 2514, 2516, 2524, 2525, 2528, 2534,
  2538, 2540, 2542, 2544, 2546, 2548, 2551, 2554, 3002, 3162, 3410, 3496, 3498,
  3700, 3790, 4000,
]);

export const NAMED_STORIES = Object.keys(ENGLISH).map(Number);

export function storyName(story: number) {
  if (!(story in ENGLISH && story in SPANISH))
    throw new Error(
      `Story value ${story} has no name in texts/en.json or texts/es.json`,
    );
  return {
    en: ENGLISH[story],
    es: SPANISH[story],
    ...(UNCERTAIN.has(story) && { uncertain: true }),
  };
}
