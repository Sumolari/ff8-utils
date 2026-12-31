import detailStyles from './detail-panel.module.css';
import { type IconName, ItemIcon } from './item-icon';
import styles from './source-title.module.css';

interface Props {
  icon: IconName;
  title: string;
  count: number;
}

/** The title of a way to get something, with the icon of the list. */
export function SourceTitle({ icon, title, count }: Props) {
  return (
    <h4
      class={`${detailStyles.sectionTitle} ${styles.title}`}
      data-source={icon}
    >
      <ItemIcon name={icon} />
      <span>
        {title} <small>{count}</small>
      </span>
    </h4>
  );
}
