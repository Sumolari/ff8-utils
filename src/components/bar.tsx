import styles from './bar.module.css';

interface Props {
  width: number;
  extra?: number;
  class?: string;
}

export function Bar({ width, extra = 0, class: className = '' }: Props) {
  return (
    <span
      aria-hidden="true"
      class={`${styles.bar} ${className}`}
      data-extra={extra > 0 || undefined}
      style={{ '--width': `${width}%`, '--extra': `${extra}%` }}
    />
  );
}
