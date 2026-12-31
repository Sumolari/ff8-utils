import { spellFilterOpen } from '@/state/store';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import { useMessages } from './messages-context';
import { RefinementFilter, SourceFilter, SpellFilter } from './spell-filter';
import styles from './spell-filter.module.css';

export function SpellFilterDialog() {
  const { ui } = useMessages();
  return (
    <DialogWindow
      open={spellFilterOpen}
      title={ui.filter}
      class={styles.dialog}
    >
      <DialogBody>
        <div class={styles.sections}>
          <SourceFilter />
          <RefinementFilter />
          <SpellFilter />
        </div>
      </DialogBody>
      <DialogActions />
    </DialogWindow>
  );
}
