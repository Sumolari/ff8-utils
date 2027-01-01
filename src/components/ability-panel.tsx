import { fill } from '@/i18n/format';
import { firstStoryOfAbility, firstStoryOfItem } from '@/logic/availability';
import {
  abilityOf,
  type LearnedAbility,
  learnersOf,
  teachersOf,
} from '@/logic/guardian-forces';
import { itemOf, REFINEMENTS } from '@/logic/items';
import { nextPoint } from '@/logic/story';
import {
  abilityDetail,
  isAbilityAvailable,
  isGfHidden,
  isItemHidden,
  layout,
  storyPoint,
  storyQuestionOpen,
} from '@/state/store';
import {
  ABILITY_ICONS,
  AbilityLink,
  GfLink,
  GfThumbnail,
} from './ability-name';
import styles from './ability-panel.module.css';
import detailStyles from './detail-panel.module.css';
import { StoryPeriods } from './enemy-story';
import { ItemIcon } from './item-icon';
import { ItemLink } from './item-name';
import { hiddenLast, RefinementList, SourceGroup } from './item-panel';
import { useMessages } from './messages-context';
import { PanelGroup } from './panel-group';
import placeStyles from './place-panel.module.css';
import { RichText } from './rich-text';

/** The details of the ability that the user points at or touches. */
export function AbilityPanel() {
  const { gfTexts, ui } = useMessages();
  const isWaiting = storyQuestionOpen.value;
  const ability = abilityDetail.shown.value;
  if (layout.value === 'phone') return null;
  if (ability !== null && !isWaiting)
    return <AbilityDetails key={ability} id={ability} />;
  return (
    <div role="status" class="empty">
      <p class="empty-title">{gfTexts.noAbility}</p>
      <p class="for-mouse">
        {isWaiting ? ui.questionFirst : gfTexts.noAbilityMouse}
      </p>
      <p class="for-touch">{gfTexts.noAbilityTouch}</p>
    </div>
  );
}

export function AbilityDetails({ id }: { id: number }) {
  const { abilities, abilityDescriptions, gfTexts, zoneTexts } = useMessages();
  const { kind, points } = abilityOf(id);
  const from = firstStoryOfAbility(id);
  const state = isAbilityAvailable(id) ? 'now' : 'later';
  const refinements = REFINEMENTS.filter(({ ability }) => ability === id);
  return (
    <div
      class={detailStyles.details}
      data-long
      data-single
      data-locked={abilityDetail.locked.value === id || undefined}
    >
      <div class={detailStyles.heading}>
        <h3 tabIndex={-1}>{abilities[id]}</h3>
        {Number.isFinite(from) && (
          <span class={placeStyles.state} data-state={state}>
            {zoneTexts.longStates[state]}
          </span>
        )}
      </div>
      <section
        class={detailStyles.scroller}
        data-scroll="y"
        aria-label={gfTexts.abilityData}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls this area.
        tabIndex={0}
      >
        <div class={placeStyles.content}>
          <p>{abilityDescriptions[id]}</p>
          <dl class={`${placeStyles.facts} ${styles.facts}`}>
            <div>
              <dt>{gfTexts.pointsLong}</dt>
              <dd>{points}</dd>
            </div>
            <div>
              <dt>{gfTexts.use}</dt>
              <dd>
                <ItemIcon name={ABILITY_ICONS[kind]} />
                <span>{gfTexts.uses[kind]}</span>
              </dd>
            </div>
          </dl>
          <PanelGroup title={gfTexts.when}>
            {Number.isFinite(from) ? (
              <StoryPeriods periods={[[from]]} />
            ) : (
              <p>{gfTexts.noSource}</p>
            )}
          </PanelGroup>
          <Learners id={id} />
          <Teachers id={id} />
          {refinements.length > 0 && (
            <SourceGroup
              icon="refine"
              title={gfTexts.refinements}
              count={refinements.length}
            >
              <RefinementList list={refinements} hasAbility={false} />
            </SourceGroup>
          )}
        </div>
      </section>
    </div>
  );
}

function Learners({ id }: { id: number }) {
  const { gfTexts } = useMessages();
  const learners = learnersOf(id);
  if (!learners.length) return null;
  return (
    <SourceGroup icon="gf" title={gfTexts.learnedBy} count={learners.length}>
      <ul class={placeStyles.entries}>
        {hiddenLast(learners, ({ gf }) => isGfHidden(gf.id)).map(
          ({ gf, entry }) => (
            <li key={gf.id}>
              <GfThumbnail name={gf.id} />
              <div>
                <GfLink name={gf.id} />
                <small>
                  <Requirement entry={entry} />
                </small>
              </div>
            </li>
          ),
        )}
      </ul>
    </SourceGroup>
  );
}

/** What a Guardian Force needs before it can learn an ability. */
export function Requirement({ entry }: { entry: LearnedAbility }) {
  const { gfTexts } = useMessages();
  const { after, isKnown, level } = entry;
  if (isKnown) return <span>{gfTexts.known}</span>;
  if (level) return <span>{fill(gfTexts.level, { level })}</span>;
  if (after === undefined) return <span>{gfTexts.free}</span>;
  return (
    <span>
      <RichText
        text={gfTexts.after}
        values={{ ability: <AbilityLink id={after} /> }}
      />
    </span>
  );
}

function Teachers({ id }: { id: number }) {
  const { gfTexts, itemTexts, zoneTexts } = useMessages();
  const items = teachersOf(id);
  if (!items.length) return null;
  return (
    <SourceGroup icon="gfAbility" title={gfTexts.taughtBy} count={items.length}>
      <ul class={placeStyles.entries}>
        {hiddenLast(items, isItemHidden).map((item) => {
          const from = firstStoryOfItem(item);
          const state = from < nextPoint(storyPoint.value) ? 'now' : 'later';
          return (
            <li key={item}>
              <ItemIcon name={itemOf(item).kind} />
              <div>
                <ItemLink id={item} />
                <small>
                  {Number.isFinite(from)
                    ? zoneTexts.longStates[state]
                    : itemTexts.noSource}
                </small>
              </div>
            </li>
          );
        })}
      </ul>
    </SourceGroup>
  );
}
