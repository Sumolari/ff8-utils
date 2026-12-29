import { useEffect, useRef } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { drawPoint } from '@/logic/draw-points';
import { LIST_OF_KIND, type Mention } from '@/logic/mentions';
import { goBackInMentions, mentionOpen, sheetMention } from '@/state/mentions';
import { enemyHash, layout, mentions } from '@/state/store';
import { AbilityDetails } from './ability-panel';
import { CardDetails } from './card-panel';
import {
  BuilderAction,
  HasOwnActions,
  MapAction,
  SolverAction,
  SpellAction,
} from './detail-actions';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import { EnemyDetails } from './enemy-panel';
import { GfDetails } from './gf-panel';
import { ItemDetails } from './item-panel';
import styles from './mention-dialog.module.css';
import { TO_LIST } from './mention-link';
import { isMentionHidden, useKindName, useMentionName } from './mention-name';
import { usePage } from './messages-context';
import { PlayerDetails } from './player-panel';
import { PointDetails } from './point-panel';
import { ShopDetails } from './shop-panel';
import { SpellDetails } from './spell-panel';
import { ZoneDetails } from './zone-panel';

/** The details of the entry that the user opened from a different page. */
export function MentionDialog() {
  const kindName = useKindName();
  const content = useRef<HTMLDivElement>(null);
  const mention = mentions.value.at(-1);
  const key = mention && keyOf(mention);
  // The effect of the dialog, which opens it, is before this one.
  useEffect(() => {
    if (key) content.current?.querySelector('h3')?.focus();
  }, [key]);
  if (!mention) return null;
  const isPhone = layout.value === 'phone';
  return (
    <DialogWindow open={mentionOpen} title={kindName(mention.kind)}>
      <BackLink />
      <DialogBody key={key} class={styles.body} data-mention>
        <div ref={content}>
          <HasOwnActions.Provider value={!isPhone}>
            <Details mention={mention} />
          </HasOwnActions.Provider>
        </div>
      </DialogBody>
      <div class={styles.actions} data-mention>
        <DialogActions>
          {!isPhone && <MainAction mention={mention} />}
          <ListLink mention={mention} isShort={isPhone} />
        </DialogActions>
      </div>
    </DialogWindow>
  );
}

const keyOf = ({ kind, id }: Mention) => `${kind}-${id}`;

/** The details before a mention: the previous mention or, on the phone, the entry of the list. */
function BackLink() {
  const { messages } = usePage();
  const nameOf = useMentionName();
  const previous = mentions.value.at(-2) ?? sheetMention();
  if (!previous) return null;
  return (
    <button type="button" class={styles.back} onClick={goBackInMentions}>
      <span>
        {isMentionHidden(previous)
          ? messages.ui.back
          : fill(messages.mentionTexts.back, { name: nameOf(previous) })}
      </span>
    </button>
  );
}

function Details({ mention }: { mention: Mention }) {
  switch (mention.kind) {
    case 'spell':
      return <SpellDetails spell={mention.id} />;
    case 'enemy':
      return <EnemyDetails enemy={mention.id} />;
    case 'gf':
      return <GfDetails name={mention.id} />;
    case 'ability':
      return <AbilityDetails id={mention.id} />;
    case 'item':
      return <ItemDetails id={mention.id} />;
    case 'shop':
      return (
        <ShopDetails number={mention.id} weapon={mention.weapon ?? null} />
      );
    case 'card':
      return <CardDetails id={mention.id} />;
    case 'player':
      return <PlayerDetails number={mention.id} />;
    case 'zone':
      return <ZoneDetails id={mention.id} scene={mention.scene ?? null} />;
    case 'point':
      return <PointDetails id={mention.id} />;
  }
}

function MainAction({ mention }: { mention: Mention }) {
  const { kind, id } = mention;
  if (kind === 'spell') return <BuilderAction spell={id} />;
  if (kind === 'player' && !isMentionHidden(mention))
    return <SolverAction player={id} />;
  if (kind === 'zone') return <MapAction kind={kind} id={id} />;
  if (kind === 'point')
    return (
      <>
        <MapAction kind={kind} id={id} />
        <SpellAction spell={drawPoint(id).spell} />
      </>
    );
  return null;
}

interface ListProps {
  mention: Mention;
  isShort: boolean;
}

function ListLink({ mention, isShort }: ListProps) {
  const { language, messages } = usePage();
  const { open, openShort } = messages.mentionTexts;
  return (
    <a
      {...TO_LIST}
      class="button"
      href={`${PATHS[language][LIST_OF_KIND[mention.kind]]}#${hashOf(mention)}`}
    >
      {isShort ? openShort : open[mention.kind]}
    </a>
  );
}

const hashOf = (mention: Mention) => {
  if (mention.kind === 'spell' || mention.kind === 'gf') return mention.id;
  if (mention.kind === 'enemy') return enemyHash(mention.id);
  if (mention.kind === 'shop' && mention.weapon !== undefined)
    return `weapon-${mention.weapon}`;
  return keyOf(mention);
};
