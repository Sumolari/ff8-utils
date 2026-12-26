import type { Cause, PlayResult } from '@/logic/arena';
import { useMessages } from './messages-context';
import styles from './play-words.module.css';

type Shout = Exclude<Cause, 'normal'>;

/** The words that cross the board during a play, as in the game. The text below the board has the same data. */
export function PlayWords({ play }: { play: PlayResult }) {
  const causes = new Set(play.captures.values());
  const rule = (['same', 'plus'] as const).find((cause) => causes.has(cause));
  const steps = [...play.turns.values()].map(({ step }) => step);
  const combos = Math.max(0, ...steps);
  return (
    <>
      {rule && <Word cause={rule} step={0} />}
      {Array.from({ length: combos }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a word is its step.
        <Word key={index} cause="combo" step={index + 1} />
      ))}
    </>
  );
}

function Word({ cause, step }: { cause: Shout; step: number }) {
  const { arenaTexts } = useMessages();
  const [before, after] = arenaTexts.shout.split('{word}');
  const word = arenaTexts.causes[cause];
  return (
    <span
      aria-hidden="true"
      class={styles.word}
      data-cause={cause}
      style={{ '--step': step }}
    >
      {before}
      <b>{word[0]}</b>
      {word.slice(1)}
      {after}
    </span>
  );
}
