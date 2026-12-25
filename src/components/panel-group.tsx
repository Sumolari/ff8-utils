import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { fill } from '@/i18n/format';
import styles from './detail-panel.module.css';
import { InfoTip } from './info-tip';
import { useMessages } from './messages-context';

interface HintProps {
  /** What the text explains. */
  title: string;
  text: string;
}

export function HintIcon({ title, text }: HintProps) {
  const { ui } = useMessages();
  const id = useId();
  return (
    <InfoTip
      id={id}
      label={fill(ui.moreInformationAbout, { title })}
      text={text}
      class={styles.info}
    />
  );
}

interface GroupProps {
  title: string;
  count?: number;
  children: ComponentChildren;
}

/** A part of the details of an entry. */
export function PanelGroup({ title, count, children }: GroupProps) {
  return (
    <div class={styles.group}>
      <h4 class={styles.sectionTitle}>
        {title}
        {count !== undefined && <small class={styles.count}>{count}</small>}
      </h4>
      {children}
    </div>
  );
}
