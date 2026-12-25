import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useRef } from 'preact/hooks';
import { InfoTip } from './info-tip';
import { useMessages } from './messages-context';
import styles from './secret.module.css';

interface Props {
  isHidden: boolean;
  /** What is hidden, without its name. */
  label: string;
  onReveal: () => void;
  children: ComponentChildren;
}

/** A name that is a spoiler: a bar that shows it. */
export function Secret({ isHidden, label, onReveal, children }: Props) {
  const { itemTexts } = useMessages();
  const id = useId();
  const box = useRef<HTMLSpanElement>(null);
  const isRevealed = useRef(false);
  useLayoutEffect(() => {
    if (isHidden || !isRevealed.current) return;
    isRevealed.current = false;
    // The name replaces the button that had the focus.
    const next =
      box.current?.querySelector<HTMLElement>('a, button') ??
      box.current?.closest<HTMLElement>('[tabindex]');
    next?.focus();
  }, [isHidden]);
  return (
    <span ref={box} class={styles.box}>
      {isHidden ? (
        <InfoTip
          id={id}
          text={itemTexts.reveal}
          class={styles.reveal}
          onSelect={() => {
            isRevealed.current = true;
            onReveal();
          }}
        >
          <HiddenName label={label} />
        </InfoTip>
      ) : (
        children
      )}
    </span>
  );
}

export function HiddenName({ label }: { label: string }) {
  return (
    <>
      <span class="visually-hidden">{label}</span>
      <span class={`hidden-name ${styles.bar}`} />
    </>
  );
}
