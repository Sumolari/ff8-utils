import { type ComponentChildren, createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { PATHS } from '@/i18n/routes';
import { drawPoint } from '@/logic/draw-points';
import { zoneOf } from '@/logic/zones';
import type { SpellName } from '@/models/spell';
import styles from './detail-panel.module.css';
import { usePage } from './messages-context';

/** The dialog of the mentions has its own row for the buttons of the details. */
export const HasOwnActions = createContext(false);

interface Props {
  class?: string;
  children: ComponentChildren;
}

/** The buttons at the end of the details of an entry. */
export function DetailActions({ class: look = '', children }: Props) {
  if (useContext(HasOwnActions)) return null;
  return <div class={`${styles.actions} ${look}`}>{children}</div>;
}

export function BuilderAction({ spell }: { spell: SpellName }) {
  const { language, messages } = usePage();
  return (
    <a class="button button-main" href={`${PATHS[language].builder}#${spell}`}>
      {messages.ui.useInBuilder}
    </a>
  );
}

export function SolverAction({ player }: { player: number }) {
  const { language, messages } = usePage();
  return (
    <a
      class="button button-main"
      href={`${PATHS[language].solver}#player-${player}`}
    >
      {messages.playerTexts.solveMatch}
    </a>
  );
}

interface MapProps {
  kind: 'zone' | 'point';
  id: number;
}

/** Some zones and draw points have no place on the map. */
export function MapAction({ kind, id }: MapProps) {
  const { language, messages } = usePage();
  if (kind === 'zone' ? !zoneOf(id).center : !drawPoint(id).tile) return null;
  return (
    <a class="button button-main" href={`${PATHS[language].map}#${kind}-${id}`}>
      {messages.zoneTexts.showOnMap}
    </a>
  );
}

export function SpellAction({ spell }: { spell: SpellName }) {
  const { language, messages } = usePage();
  return (
    <a class="button" href={`${PATHS[language].spellList}#${spell}`}>
      {messages.zoneTexts.showSpell}
    </a>
  );
}
