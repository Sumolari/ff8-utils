import type { Character } from '@/logic/story';
import type { Loadout } from '@/logic/team';
import { startTeamDrag } from '@/state/drag';
import { layout } from '@/state/store';
import {
  heldLoadout,
  kitOfLoadout,
  loadoutOf,
  shownMember,
  teamHeld,
  teamTarget,
} from '@/state/team';
import builderStyles from './builder-page.module.css';
import { useMessages } from './messages-context';

export const LIST_ID = 'team-list';

/** The list is below the slots on small screens. */
export const scrollToList = () => {
  if (layout.value !== 'computer')
    document
      .getElementById(LIST_ID)
      ?.scrollIntoView({ block: 'start', behavior: 'smooth' });
};

const workingParts = (loadout: Loadout) => {
  const { commands, equipped, junctions } = kitOfLoadout(loadout);
  return {
    commands: commands.ids,
    equipped: equipped.ids,
    junctions,
    stock: loadout.stock,
  };
};
/** The junctions and the abilities that work now, and those after the user drops the thing. */
export const junctionsOf = (name: Character) => {
  const present = workingParts(loadoutOf(name));
  const next =
    heldLoadout.value && name === shownMember.value
      ? workingParts(heldLoadout.value)
      : present;
  return { present, next };
};

/** The attributes of an element on which the user can drop something. */
export const targetOf = (target: string) => ({
  'data-target': target,
  'data-over': (teamHeld.value && teamTarget.value === target) || undefined,
});

/** The attributes of a thing that the user can move. */
export const dragOf = (thing?: Parameters<typeof startTeamDrag>[1]) => ({
  onPointerDown: (event: PointerEvent) => startTeamDrag(event, thing),
  onContextMenu: (event: Event) => event.preventDefault(),
});

/** The name that follows the pointer. */
export function TeamGhost() {
  const { abilities, guardianForces, spells } = useMessages();
  const thing = teamHeld.value;
  return (
    <div
      data-ghost
      aria-hidden="true"
      class={builderStyles.ghost}
      data-below={(thing && thing.kind !== 'gf') || undefined}
      data-visible={thing !== null || undefined}
    >
      {thing?.kind === 'gf' && guardianForces[thing.name]}
      {thing?.kind === 'spell' && spells[thing.name]}
      {thing?.kind === 'ability' && abilities[thing.id]}
    </div>
  );
}
