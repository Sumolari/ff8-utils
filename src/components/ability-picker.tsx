import { useId, useState } from 'preact/hooks';
import { firstStoryOfItem, isItemAt } from '@/logic/availability';
import {
  ABILITIES,
  type Ability,
  abilitiesByKind,
  type GfName,
  teachersOf,
} from '@/logic/guardian-forces';
import { itemOf } from '@/logic/items';
import { normalize } from '@/logic/search';
import { abilitiesOf, allAbilities } from '@/logic/team';
import { isItemHidden, storyPoint } from '@/state/store';
import { abilityPickerOpen, gfAbilities, setLearned } from '@/state/team';
import { ABILITY_ICONS } from './ability-name';
import styles from './ability-picker.module.css';
import { DialogWindow } from './dialog-window';
import { ItemIcon } from './item-icon';
import { useItemName } from './item-name';
import { useMessages } from './messages-context';
import pickerStyles from './picker.module.css';
import { PickerField } from './picker-field';
import { HiddenName } from './secret';

/** The list of the abilities that a Guardian Force learns only with an item. */
export function AbilityPicker({ gf }: { gf: GfName }) {
  const { teamTexts } = useMessages();
  return (
    <DialogWindow
      open={abilityPickerOpen}
      title={teamTexts.withItem}
      class={pickerStyles.dialog}
    >
      <AbilitySearch gf={gf} />
    </DialogWindow>
  );
}

/** The words of an ability that the user can search. The name of a hidden item is a spoiler. */
const useSearchText = () => {
  const { abilities, abilityDescriptions, gfTexts } = useMessages();
  const nameOfItem = useItemName();
  return ({ id, kind }: Ability) =>
    normalize(
      [
        abilities[id],
        abilityDescriptions[id],
        gfTexts.kinds[kind],
        ...teachersOf(id)
          .filter((item) => !isItemHidden(item))
          .map(nameOfItem),
      ].join(' '),
    );
};

function AbilitySearch({ gf }: { gf: GfName }) {
  const { gfTexts, teamTexts } = useMessages();
  const id = useId();
  const textOf = useSearchText();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const words = normalize(query.trim()).split(/\s+/).filter(Boolean);
  const own = allAbilities(gf);
  const learned = abilitiesOf(gf, gfAbilities.value);
  const groups = abilitiesByKind(
    ABILITIES.filter((ability) => {
      if (own.includes(ability.id) || !teachersOf(ability.id).length)
        return false;
      const text = textOf(ability);
      return words.every((word) => text.includes(word));
    }),
  );
  const entries = groups.flatMap(({ entries: list }) => list);
  const optionId = (ability: Ability) => `${id}-${ability.id}`;
  const toggle = ({ id: ability }: Ability) =>
    setLearned(gf, ability, !learned.includes(ability));
  return (
    <>
      <PickerField
        label={teamTexts.searchAbility}
        listId={id}
        options={entries.map(optionId)}
        active={active}
        query={query}
        onQuery={setQuery}
        onActive={setActive}
        onChoose={(index) => toggle(entries[index])}
      />
      <div
        id={id}
        role="listbox"
        aria-label={teamTexts.withItem}
        aria-multiselectable="true"
        class={pickerStyles.list}
        data-scroll="y"
      >
        {groups.map(({ kind, entries: list }) => (
          // biome-ignore lint/a11y/useSemanticElements: the group is a part of a list box.
          <div key={kind} role="group" aria-labelledby={`${id}-${kind}`}>
            <p id={`${id}-${kind}`} class={pickerStyles.area}>
              {gfTexts.kinds[kind]}
            </p>
            {list.map((ability) => (
              // biome-ignore lint/a11y/useKeyWithClickEvents: the keys are in the search field.
              <div
                key={ability.id}
                id={optionId(ability)}
                role="option"
                tabIndex={-1}
                class={pickerStyles.option}
                data-active={entries[active] === ability || undefined}
                data-dim={!isTaught(ability) || undefined}
                aria-selected={learned.includes(ability.id)}
                onPointerMove={() => setActive(entries.indexOf(ability))}
                // The focus stays in the search field.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => toggle(ability)}
              >
                <AbilitySummary ability={ability} />
              </div>
            ))}
          </div>
        ))}
      </div>
      {!entries.length && (
        <p role="status" class={pickerStyles.none}>
          {teamTexts.noAbilitiesFound}
        </p>
      )}
    </>
  );
}

const isTaught = ({ id }: Ability) =>
  teachersOf(id).some((item) => isItemAt(item, storyPoint.value));

function AbilitySummary({ ability }: { ability: Ability }) {
  const { abilities, abilityDescriptions, gfTexts, itemTexts, zoneTexts } =
    useMessages();
  const nameOfItem = useItemName();
  const { id, kind } = ability;
  const items = teachersOf(id);
  const hasSource = items.some((item) =>
    Number.isFinite(firstStoryOfItem(item)),
  );
  return (
    <>
      <span aria-hidden="true" class={styles.check} />
      <ItemIcon name={ABILITY_ICONS[kind]} />
      <span class={pickerStyles.name}>
        <span>{abilities[id]}</span>
        <small>{abilityDescriptions[id]}</small>
      </span>
      <span class={styles.source}>
        {items.map((item) => (
          <span key={item} class={styles.item}>
            <ItemIcon name={itemOf(item).kind} />
            {isItemHidden(item) ? (
              <HiddenName label={itemTexts.hidden.item} />
            ) : (
              nameOfItem(item)
            )}
          </span>
        ))}
        <small>
          {hasSource
            ? zoneTexts.longStates[isTaught(ability) ? 'now' : 'later']
            : gfTexts.noSource}
        </small>
      </span>
    </>
  );
}
