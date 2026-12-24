import { useEffect, useRef, useState } from 'preact/hooks';
import styles from './tooltip.module.css';

interface Props {
  id: string;
  label: string;
  text: string;
  /** The look of the icon. */
  class: string;
}

/** An icon that shows a text while the pointer is over it, or after a click until the next one. */
export function InfoTip({ id, label, text, class: look }: Props) {
  const button = useRef<HTMLButtonElement>(null);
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
    <span class={styles.tip}>
      <button
        ref={button}
        type="button"
        class={`${styles.trigger} ${look}`}
        aria-label={label}
        aria-expanded={isOpen}
        aria-describedby={id}
        onClick={() => setOpen(!isOpen)}
        onBlur={() => setOpen(false)}
      />
      <span role="tooltip" id={id} class={styles.tooltip}>
        {text}
      </span>
    </span>
  );
}
