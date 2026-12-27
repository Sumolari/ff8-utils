import { fill } from '@/i18n/format';
import { firstStoryOfWeapon, isWeaponAt } from '@/logic/availability';
import { itemOf, WEAPONS } from '@/logic/items';
import type { Character } from '@/logic/story';
import { weaponOf, weaponsOf } from '@/logic/team';
import { isItemHidden, storyPoint } from '@/state/store';
import { loadoutOf, setWeapon, weaponPickerOpen } from '@/state/team';
import { useCloseDialog } from './dialog';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import { ItemIcon } from './item-icon';
import { useItemName } from './item-name';
import { useMessages } from './messages-context';
import pickerStyles from './picker.module.css';
import { HiddenName } from './secret';
import styles from './weapon-picker.module.css';
import { WeaponPicture } from './weapon-picture';

/** The present weapon of a member. It opens the list of the weapons. */
export function WeaponButton({ name }: { name: Character }) {
  const { teamTexts, weapons } = useMessages();
  const { index } = weaponOf(name, loadoutOf(name).weapon);
  return (
    <div class={styles.field}>
      <span aria-hidden="true">{teamTexts.weapon}</span>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${teamTexts.weapon}: ${weapons[index]}`}
        onClick={() => {
          weaponPickerOpen.value = true;
        }}
      >
        <WeaponPicture index={index} />
        {weapons[index]}
      </button>
    </div>
  );
}

export function WeaponPicker({ name }: { name: Character }) {
  const { characters, teamTexts } = useMessages();
  return (
    <DialogWindow
      open={weaponPickerOpen}
      title={fill(teamTexts.weaponsOf, { name: characters[name] })}
      class={styles.dialog}
    >
      <DialogBody>
        <ul class={styles.list}>
          {weaponsOf(name).map(({ index }) => (
            <li key={index}>
              <WeaponOption name={name} index={index} />
            </li>
          ))}
        </ul>
      </DialogBody>
      <DialogActions />
    </DialogWindow>
  );
}

function WeaponOption({ name, index }: { name: Character; index: number }) {
  const { itemTexts, stats, weapons, zoneTexts } = useMessages();
  const close = useCloseDialog();
  const nameOfItem = useItemName();
  const { hit, str } = weaponOf(name, index);
  const isSelected = weaponOf(name, loadoutOf(name).weapon).index === index;
  const isAvailable = isWeaponAt(index, storyPoint.value);
  return (
    <button
      type="button"
      autofocus={isSelected}
      class={styles.option}
      data-weapon={index}
      data-dim={!isAvailable || undefined}
      aria-pressed={isSelected}
      onClick={() => {
        setWeapon(name, index);
        close();
      }}
    >
      <WeaponPicture index={index} />
      <span class={pickerStyles.name}>
        <span>{weapons[index]}</span>
        <small>
          {stats.str.short} +{str} · {stats.hit.short} {hit}
        </small>
        {Number.isFinite(firstStoryOfWeapon(index)) && (
          <small>{zoneTexts.longStates[isAvailable ? 'now' : 'later']}</small>
        )}
      </span>
      <span class={styles.items}>
        {WEAPONS[index].items.map(({ item, amount }) => (
          <span key={item}>
            <ItemIcon name={itemOf(item).kind} />
            <span>
              {fill(itemTexts.quantity, { amount })}{' '}
              {isItemHidden(item) ? (
                <HiddenName label={itemTexts.hidden.item} />
              ) : (
                nameOfItem(item)
              )}
            </span>
          </span>
        ))}
      </span>
    </button>
  );
}
