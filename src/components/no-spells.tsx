import { settingsOpen, visibleCount } from '@/state/store';
import { useMessages } from './messages-context';
import styles from './no-spells.module.css';

export function NoSpells() {
  const { ui } = useMessages();
  if (visibleCount.value > 0) return null;
  return (
    <div class={styles.message}>
      <p>{ui.noSpells}</p>
      <button
        type="button"
        class="button"
        onClick={() => {
          settingsOpen.value = true;
        }}
      >
        {ui.filter}
      </button>
    </div>
  );
}
