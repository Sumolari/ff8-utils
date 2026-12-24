import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import styles from './tooltip.module.css';

interface Props {
  id: string;
  /** The name of an icon. A trigger with a text does not need it. */
  label?: string;
  text: string;
  /** The look of the trigger. */
  class: string;
  children?: ComponentChildren;
  /** The trigger is a part of a sentence. */
  isInText?: boolean;
  /** The action of a click. A finger cannot point at the trigger, so its first tap only shows the text. */
  onSelect?: () => void;
}

/** An icon or a text that shows a text while the pointer is over it, or after a click until the next one. */
export function InfoTip({
  id,
  label,
  text,
  class: look,
  children,
  isInText,
  onSelect,
}: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const isTouch = useRef(false);
  const [isOpen, setOpen] = useState(false);
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = ({ target }: PointerEvent) => {
      if (!button.current?.contains(target as Node)) setOpen(false);
    };
    addEventListener('pointerdown', onPointerDown);
    return () => removeEventListener('pointerdown', onPointerDown);
  }, [isOpen]);
  return (
    <span class={isInText ? styles.tipInText : styles.tip}>
      <button
        ref={button}
        type="button"
        class={`${styles.trigger} ${look}`}
        aria-label={label}
        aria-expanded={isOpen}
        aria-describedby={id}
        onPointerDown={({ pointerType }) => {
          isTouch.current = pointerType === 'touch';
        }}
        onClick={() => {
          if (onSelect && (isOpen || !isTouch.current)) onSelect();
          else setOpen(!isOpen);
        }}
        onBlur={() => setOpen(false)}
      >
        {children}
      </button>
      <span role="tooltip" id={id} class={styles.tooltip}>
        {text}
      </span>
    </span>
  );
}
