import { fill } from '@/i18n/format';
import type { Character } from '@/logic/story';
import { type AbilityGroup, NO_ABILITY } from '@/logic/team';
import { isClickOfDrag } from '@/state/drag';
import {
  type AbilitySlot,
  abilityTarget,
  isAbilitySlot,
  selectAbilitySlot,
  unequip,
} from '@/state/team';
import styles from './ability-slots.module.css';
import { useMessages } from './messages-context';
import { HintIcon } from './panel-group';
import { dragOf, junctionsOf, scrollToList, targetOf } from './team-parts';

interface Props {
  name: Character;
  group: AbilityGroup;
}

export function AbilitySlots({ name, group }: Props) {
  const { teamTexts } = useMessages();
  const title = teamTexts[group];
  const { present } = junctionsOf(name);
  return (
    <section class={styles.group} data-group={group}>
      <h3>
        {title}
        {group === 'commands' && (
          <HintIcon title={title} text={teamTexts.commandsHint} />
        )}
      </h3>
      <div class={styles.slots}>
        {present[group].map((_, position) => (
          <Slot
            // biome-ignore lint/suspicious/noArrayIndexKey: the position is the identity of the slot.
            key={position}
            name={name}
            slot={{ group, position }}
          />
        ))}
      </div>
    </section>
  );
}

function Slot({ name, slot }: { name: Character; slot: AbilitySlot }) {
  const { abilities, teamTexts, ui } = useMessages();
  const { group, position } = slot;
  const { present, next } = junctionsOf(name);
  const own = present[group][position];
  const id = next[group][position];
  const text = id === NO_ABILITY ? ui.empty : abilities[id];
  const isEmpty = own === NO_ABILITY;
  return (
    <button
      type="button"
      class={styles.slot}
      data-ability-slot={`${group}-${position}`}
      data-filled={!isEmpty || undefined}
      data-preview={id !== own || undefined}
      aria-pressed={isAbilitySlot(group, position)}
      aria-label={fill(teamTexts.abilitySlot, {
        slot: fill(
          group === 'commands' ? teamTexts.command : teamTexts.ability,
          { number: position + 1 },
        ),
        ability: text,
      })}
      title={
        isEmpty
          ? undefined
          : fill(teamTexts.unequip, { ability: abilities[own] })
      }
      {...targetOf(abilityTarget(slot))}
      {...dragOf(isEmpty ? undefined : { kind: 'ability', id: own })}
      onClick={() => {
        if (isClickOfDrag()) return;
        if (!isEmpty) {
          unequip(name, own);
          return;
        }
        selectAbilitySlot(slot);
        if (isAbilitySlot(group, position)) scrollToList();
      }}
    >
      {text}
    </button>
  );
}
