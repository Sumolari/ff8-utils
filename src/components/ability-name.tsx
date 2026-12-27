import { PATHS } from '@/i18n/routes';
import {
  type AbilityKind,
  type GfName,
  GUARDIAN_FORCES,
} from '@/logic/guardian-forces';
import { isGfHidden, revealSecret } from '@/state/store';
import styles from './ability-name.module.css';
import detailStyles from './detail-panel.module.css';
import type { IconName } from './item-icon';
import { useFormats, usePage } from './messages-context';
import { Secret } from './secret';

export const ABILITY_ICONS: Record<AbilityKind, IconName> = {
  junction: 'junction',
  command: 'battle',
  stat: 'attribute',
  character: 'character',
  party: 'party',
  gf: 'gf',
  menu: 'shop',
  refine: 'refine',
};

/** A link to the details of an ability. */
export function AbilityLink({ id }: { id: number }) {
  const { language, messages } = usePage();
  return (
    <a
      class={`${detailStyles.link} ${styles.link}`}
      href={`${PATHS[language].abilityList}#ability-${id}`}
    >
      {messages.abilities[id]}
    </a>
  );
}

/** A link to the details of a Guardian Force. A hidden name is a button that shows it. */
export function GfLink({ name }: { name: GfName }) {
  const { language, messages } = usePage();
  return (
    <Secret
      isHidden={isGfHidden(name)}
      label={messages.gfTexts.hidden}
      onReveal={() => revealSecret('gf', name)}
    >
      <a
        class={`${detailStyles.link} ${styles.link}`}
        href={`${PATHS[language].gfList}#${name}`}
      >
        {messages.guardianForces[name]}
      </a>
    </Secret>
  );
}

/** A small picture of the 3D model. It is only decoration: the name is next to it. */
export function GfThumbnail({ name }: { name: GfName }) {
  return (
    <span
      aria-hidden="true"
      class={styles.thumbnail}
      data-hidden={isGfHidden(name) || undefined}
      style={{ '--index': GUARDIAN_FORCES.findIndex(({ id }) => id === name) }}
    />
  );
}

/** Returns a function that writes a change of the affinity with its sign. */
export const useChangeText = () => {
  const { formatNumber } = useFormats();
  return (change: number) =>
    `${change < 0 ? '−' : '+'}${formatNumber(Math.abs(change))}`;
};
