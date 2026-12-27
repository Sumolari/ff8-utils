import { fill } from '@/i18n/format';
import {
  ABILITIES,
  type Ability,
  abilitiesByKind,
} from '@/logic/guardian-forces';
import { normalize } from '@/logic/search';
import { groupOfAbility } from '@/logic/team';
import { isClickOfDrag } from '@/state/drag';
import {
  abilitySlot,
  canEquip,
  equip,
  kitOfMember,
  shownMember,
  unequip,
} from '@/state/team';
import { ABILITY_ICONS } from './ability-name';
import { ItemIcon } from './item-icon';
import { useMessages } from './messages-context';
import styles from './team-abilities.module.css';
import { dragOf } from './team-parts';
import listStyles from './team-spells.module.css';

/** The commands and the passive abilities that the Guardian Forces of the member learned. */
export function TeamAbilities({ words }: { words: string }) {
  const { abilities, abilityDescriptions, characters, gfTexts, teamTexts } =
    useMessages();
  const member = shownMember.value;
  const name = characters[member];
  const { commands, equipped } = kitOfMember(member);
  const available = [...commands.available, ...equipped.available];
  const group = abilitySlot.value?.group;
  const groups = abilitiesByKind(
    ABILITIES.filter(
      (ability) =>
        available.includes(ability.id) &&
        (!group || groupOfAbility(ability) === group) &&
        normalize(
          `${abilities[ability.id]} ${abilityDescriptions[ability.id]}`,
        ).includes(words),
    ),
  );
  return (
    <>
      <p class={listStyles.hint}>
        {fill(available.length ? teamTexts.abilityHint : teamTexts.noPassive, {
          name,
        })}
      </p>
      {groups.map(({ kind, entries }) => (
        <section key={kind}>
          <h3>{gfTexts.kinds[kind]}</h3>
          <ul class={listStyles.rows}>
            {entries.map((ability) => (
              <AbilityRow key={ability.id} ability={ability} />
            ))}
          </ul>
        </section>
      ))}
      {available.length > 0 && !groups.length && (
        <p role="status" class={listStyles.hint}>
          {teamTexts.noAbilitiesFound}
        </p>
      )}
    </>
  );
}

function AbilityRow({ ability }: { ability: Ability }) {
  const { abilities, abilityDescriptions, teamTexts } = useMessages();
  const member = shownMember.value;
  const { id, kind } = ability;
  const { commands, equipped } = kitOfMember(member);
  const slot = abilitySlot.value;
  const isEquipped = [...commands.ids, ...equipped.ids].includes(id);
  const isRemoved =
    isEquipped &&
    (!slot || kitOfMember(member)[slot.group].ids[slot.position] === id);
  const isBlocked = !isRemoved && !canEquip(member, id);
  return (
    <li class={styles.row}>
      <button
        type="button"
        class={styles.ability}
        data-ability={id}
        aria-pressed={isEquipped}
        aria-disabled={isBlocked}
        title={isBlocked ? teamTexts.noFreeSlot : undefined}
        {...dragOf({ kind: 'ability', id })}
        onClick={() => {
          if (isClickOfDrag()) return;
          if (isRemoved) unequip(member, id);
          else equip(member, id);
        }}
      >
        <ItemIcon name={ABILITY_ICONS[kind]} />
        <span class={styles.text}>
          <span>{abilities[id]}</span>
          <small>{abilityDescriptions[id]}</small>
        </span>
      </button>
    </li>
  );
}
