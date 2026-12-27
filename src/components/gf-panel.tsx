import type { ComponentChildren } from 'preact';
import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import { isGfAt, periodsOfGf } from '@/logic/availability';
import {
  abilityOf,
  type GfName,
  type GuardianForce,
  gfOf,
} from '@/logic/guardian-forces';
import { itemOf } from '@/logic/items';
import { isSpell } from '@/logic/spells';
import { ALL_CHARACTERS, type Character } from '@/logic/story';
import { ElementalStat } from '@/models/stat';
import {
  gfDetail,
  isCharacterHidden,
  isEnemyHidden,
  isGfHidden,
  layout,
  revealSecret,
  storyPoint,
} from '@/state/store';
import {
  ABILITY_ICONS,
  AbilityLink,
  GfLink,
  useChangeText,
} from './ability-name';
import { Requirement } from './ability-panel';
import detailStyles from './detail-panel.module.css';
import { EffectIcon } from './effect-icons';
import { EnemyLinks } from './enemy-link';
import { StoryPeriods } from './enemy-story';
import { GfModel } from './gf-model';
import styles from './gf-panel.module.css';
import { ItemIcon } from './item-icon';
import { ItemLink, Thing } from './item-name';
import { hiddenLast, SourceGroup } from './item-panel';
import itemStyles from './item-panel.module.css';
import { useFormats, useMessages, usePage } from './messages-context';
import { PanelGroup } from './panel-group';
import { PlaceLink, ZoneThumbnail } from './place-name';
import placeStyles from './place-panel.module.css';
import { Portrait } from './portrait';
import { RichText } from './rich-text';
import { Secret } from './secret';

/** The details of the Guardian Force that the user points at or touches. */
export function GfPanel() {
  const { gfTexts } = useMessages();
  const name = gfDetail.shown.value;
  if (layout.value === 'phone') return null;
  if (name) return <GfDetails key={name} name={name} />;
  return (
    <div role="status" class="empty">
      <p class="empty-title">{gfTexts.noGf}</p>
      <p class="for-mouse">{gfTexts.noGfMouse}</p>
      <p class="for-touch">{gfTexts.noGfTouch}</p>
    </div>
  );
}

export function GfDetails({ name }: { name: GfName }) {
  const { gfTexts, guardianForces, zoneTexts } = useMessages();
  const gf = gfOf(name);
  const isHidden = isGfHidden(name);
  const state = isGfAt(name, storyPoint.value) ? 'now' : 'later';
  return (
    <div
      class={detailStyles.details}
      data-long
      data-single
      data-locked={gfDetail.locked.value === name || undefined}
    >
      <div class={detailStyles.heading}>
        <h3 tabIndex={-1}>
          <Secret
            isHidden={isHidden}
            label={gfTexts.hidden}
            onReveal={() => revealSecret('gf', name)}
          >
            {guardianForces[name]}
          </Secret>
        </h3>
        <span class={placeStyles.state} data-state={state}>
          {zoneTexts.longStates[state]}
        </span>
      </div>
      <section
        class={detailStyles.scroller}
        data-scroll="y"
        aria-label={gfTexts.gfData}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls this area.
        tabIndex={0}
      >
        {!isHidden && (
          <div class={placeStyles.content}>
            <Overview gf={gf} />
            <Origins gf={gf} />
            <PanelGroup title={gfTexts.whenToGet}>
              <StoryPeriods periods={periodsOfGf(name)} />
            </PanelGroup>
            <Affinity gf={gf} />
            <Abilities gf={gf} />
          </div>
        )}
      </section>
    </div>
  );
}

function Overview({ gf: { element, id, models } }: { gf: GuardianForce }) {
  const { effects, gfTexts, guardianForceAttacks, guardianForceDescriptions } =
    useMessages();
  return (
    <div class={styles.overview}>
      <div class={styles.models}>
        {models.map((model) => (
          <GfModel key={model} gf={id} model={model} />
        ))}
      </div>
      <dl class={`${placeStyles.facts} ${styles.facts}`}>
        <div>
          <dt>{gfTexts.element}</dt>
          <dd>
            {element ? (
              <>
                <EffectIcon effect={element} stat={ElementalStat.atk} />
                <span>{effects[element]}</span>
              </>
            ) : (
              gfTexts.noElement
            )}
          </dd>
        </div>
        <div>
          <dt>{gfTexts.attack}</dt>
          <dd>{guardianForceAttacks[id]}</dd>
        </div>
        <div>
          <dt>{gfTexts.effect}</dt>
          <dd>{guardianForceDescriptions[id]}</dd>
        </div>
      </dl>
    </div>
  );
}

function Origins({ gf }: { gf: GuardianForce }) {
  const { gfTexts, guardianForceHow } = useMessages();
  const { battle, draw, id, item, needs, zones } = gf;
  const how = (guardianForceHow as Partial<Record<GfName, string>>)[id];
  return (
    <PanelGroup title={gfTexts.howToGet}>
      <div class={styles.origins}>
        {how && <p>{how}</p>}
        {zones && (
          <ul class={placeStyles.entries}>
            {zones.map((zone) => (
              <li key={zone}>
                <ZoneThumbnail zone={zone} />
                <div>
                  <PlaceLink zone={zone} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {item !== undefined && (
          <Origin title={gfTexts.item}>
            <span class={styles.item}>
              <ItemIcon name={itemOf(item).kind} />
              <ItemLink id={item} />
            </span>
          </Origin>
        )}
        {needs && (
          <Origin title={gfTexts.needs}>
            <ul class={styles.items}>
              {needs.map((other) => (
                <li key={other.item}>
                  <Thing
                    thing={{
                      type: 'item',
                      id: other.item,
                      amount: other.amount,
                    }}
                  />
                </li>
              ))}
            </ul>
          </Origin>
        )}
        {battle && (
          <Origin title={gfTexts.battle}>
            <EnemyLinks enemies={hiddenLast(battle, isEnemyHidden)} />
          </Origin>
        )}
        {draw && (
          <Origin title={gfTexts.draw}>
            <EnemyLinks enemies={hiddenLast(draw, isEnemyHidden)} />
          </Origin>
        )}
      </div>
    </PanelGroup>
  );
}

function Origin({
  title,
  children,
}: {
  title: string;
  children: ComponentChildren;
}) {
  return (
    <div>
      <h5 class={styles.subtitle}>{title}</h5>
      {children}
    </div>
  );
}

/** The most frequent change of the calls of the other Guardian Forces. */
const usualChange = (changes: number[]) => {
  const groups = [...Map.groupBy(changes, (change) => change)];
  return groups.toSorted(([, a], [, b]) => b.length - a.length)[0][0];
};

function Affinity({ gf: { affinity, id } }: { gf: GuardianForce }) {
  const { language, messages } = usePage();
  const { separator } = useFormats();
  const { gfTexts, spells } = messages;
  const changeText = useChangeText();
  const { [id]: own, ...others } = affinity.calls;
  const usual = usualChange(Object.values(others));
  const special = (Object.entries(others) as [GfName, number][]).filter(
    ([, change]) => change !== usual,
  );
  const spellGroups = [
    ...Map.groupBy(
      Object.keys(affinity.spells).filter(isSpell),
      (spell) => affinity.spells[spell] as number,
    ),
  ].toSorted(([a], [b]) => b - a);
  return (
    <PanelGroup title={gfTexts.affinity}>
      <p class={styles.hint}>{gfTexts.affinityHint}</p>
      <h5 class={styles.subtitle}>{gfTexts.start}</h5>
      <ul class={styles.characters}>
        {hiddenLast([...ALL_CHARACTERS], isCharacterHidden).map((name) => (
          <StartAffinity key={name} name={name} value={affinity.start[name]} />
        ))}
      </ul>
      <h5 class={styles.subtitle}>{gfTexts.callTitle}</h5>
      <ul class={styles.changes}>
        <Change value={own}>{gfTexts.call}</Change>
        {special.map(([name, change]) => (
          <Change key={name} value={change}>
            <RichText
              text={gfTexts.callOther}
              values={{ gf: <GfLink name={name} /> }}
            />
          </Change>
        ))}
        <Change value={usual}>{gfTexts.callOthers}</Change>
      </ul>
      {spellGroups.length > 0 && (
        <>
          <h5 class={styles.subtitle}>{gfTexts.cast}</h5>
          <ul class={styles.changes}>
            {spellGroups.map(([change, names]) => (
              <Change key={change} value={change}>
                {names.map((spell, index) => (
                  <span key={spell}>
                    {index > 0 && separator}
                    <a
                      class={detailStyles.link}
                      href={`${PATHS[language].spellList}#${spell}`}
                    >
                      {spells[spell]}
                    </a>
                  </span>
                ))}
              </Change>
            ))}
          </ul>
        </>
      )}
      <h5 class={styles.subtitle}>{gfTexts.give}</h5>
      <ul class={styles.changes}>
        {affinity.items.map(({ item, change }) => (
          <li key={item}>
            <b>{changeText(change)}</b>
            <span class={styles.item}>
              <ItemIcon name={itemOf(item).kind} />
              <ItemLink id={item} />
            </span>
          </li>
        ))}
      </ul>
      <p class={styles.hint}>{gfTexts.itemsHint}</p>
    </PanelGroup>
  );
}

interface StartProps {
  name: Character;
  value: number;
}

/** The value of a hidden character is also hidden, because it can tell who the character is. */
function StartAffinity({ name, value }: StartProps) {
  const { characters, itemTexts } = useMessages();
  const { formatNumber } = useFormats();
  const isHidden = isCharacterHidden(name);
  return (
    <li>
      {isHidden ? (
        <i class={styles.noPortrait} />
      ) : (
        <Portrait name={name} class={itemStyles.portrait} />
      )}
      <Secret
        isHidden={isHidden}
        label={itemTexts.hidden.character}
        onReveal={() => revealSecret('character', name)}
      >
        {characters[name]}
      </Secret>
      {!isHidden && <b>{formatNumber(value)}</b>}
    </li>
  );
}

function Change({
  value,
  children,
}: {
  value: number;
  children: ComponentChildren;
}) {
  const changeText = useChangeText();
  return (
    <li>
      <b data-negative={value < 0 || undefined}>{changeText(value)}</b>
      <span>{children}</span>
    </li>
  );
}

function Abilities({ gf: { abilities } }: { gf: GuardianForce }) {
  const { gfTexts } = useMessages();
  return (
    <SourceGroup
      icon="gfAbility"
      title={gfTexts.abilityList}
      count={abilities.length}
    >
      <ul class={styles.abilities}>
        {abilities.map((entry) => {
          const { kind, points } = abilityOf(entry.ability);
          return (
            <li key={entry.ability}>
              <ItemIcon name={ABILITY_ICONS[kind]} />
              <div>
                <AbilityLink id={entry.ability} />
                <small>
                  <Requirement entry={entry} />
                </small>
              </div>
              <span class={styles.points}>
                {!entry.isKnown && fill(gfTexts.abilityCount, { points })}
              </span>
            </li>
          );
        })}
      </ul>
    </SourceGroup>
  );
}
