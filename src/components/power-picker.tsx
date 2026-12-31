import { POWER_VIEWS, powerView } from '@/state/store';
import { HoverTip } from './hover-tip';
import { useMessages } from './messages-context';
import styles from './power.module.css';

/** The ways to show the power in the tables of spells. Each button is a small example. */
export function PowerPicker() {
  const { ui } = useMessages();
  return (
    // biome-ignore lint/a11y/useSemanticElements: the group is not a part of a form.
    <div role="group" aria-label={ui.power} class={styles.picker}>
      {POWER_VIEWS.map((view) => (
        <button
          key={view}
          type="button"
          aria-pressed={view === powerView.value}
          onClick={() => {
            powerView.value = view;
          }}
        >
          <HoverTip text={ui.powerViews[view]}>
            <span class={styles.example} data-view={view}>
              99
            </span>
          </HoverTip>
        </button>
      ))}
    </div>
  );
}
