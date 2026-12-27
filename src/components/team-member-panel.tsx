import { effectText, fill, slotLabel, slotName } from '@/i18n/format';
import { isLevel } from '@/logic/levels';
import {
  ELEMENT_SLOTS,
  groupOfStat,
  type Slot,
  STAT_SLOTS,
  STATUS_SLOTS,
  statOfSlot,
} from '@/logic/slots';
import type { Character } from '@/logic/story';
import { effectsWith, shownStat, slotValue, weaponsOf } from '@/logic/team';
import { BaseStat, ElementalStat, type Stat, StatusStat } from '@/models/stat';
import { isClickOfDrag } from '@/state/drag';
import { partyLevels } from '@/state/store';
import {
  heldGains,
  kitOfMember,
  levelOfMember,
  memberTarget,
  panelMember,
  releaseTeamSlot,
  selectTeamSlot,
  setMemberLevel,
  slotTarget,
  statsOfMember,
  teamSlot,
} from '@/state/team';
import { AbilitySlots } from './ability-slots';
import { EffectIcon, EffectIcons } from './effect-icons';
import { useFormats, useMessages } from './messages-context';
import { HintIcon } from './panel-group';
import styles from './team-member-panel.module.css';
import { dragOf, junctionsOf, scrollToList, targetOf } from './team-parts';
import { WeaponButton, WeaponPicker } from './weapon-picker';
import { Window } from './window';

export function TeamMemberPanel() {
  const { characters, ui } = useMessages();
  const name = panelMember.value;
  return (
    <Window title={characters[name]} class={styles.window}>
      <div
        class={styles.content}
        data-scroll="y"
        {...targetOf(memberTarget(name))}
      >
        <Settings key={name} name={name} />
        <SlotGroup title={ui.stats} slots={STAT_SLOTS} name={name} hasHint />
        <SlotGroup title={ui.elements} slots={ELEMENT_SLOTS} name={name} />
        <Totals name={name} stat={ElementalStat.def} />
        <SlotGroup title={ui.status} slots={STATUS_SLOTS} name={name} />
        <Totals name={name} stat={StatusStat.def} />
      </div>
    </Window>
  );
}

function Settings({ name }: { name: Character }) {
  const { teamTexts } = useMessages();
  const level = partyLevels.value[name];
  return (
    <div class={styles.settings}>
      <label class={styles.field}>
        <span>{teamTexts.level}</span>
        <input
          type="number"
          inputmode="numeric"
          min={1}
          max={100}
          placeholder={String(levelOfMember(name))}
          title={fill(teamTexts.levelHint, { level: levelOfMember(name) })}
          value={level ?? ''}
          onInput={({ currentTarget: { value, valueAsNumber } }) => {
            if (isLevel(valueAsNumber)) setMemberLevel(name, valueAsNumber);
            else if (value === '') setMemberLevel(name, null);
          }}
          onBlur={({ currentTarget }) => {
            currentTarget.value = String(partyLevels.value[name] ?? '');
          }}
        />
      </label>
      {weaponsOf(name).length > 1 && (
        <>
          <WeaponButton name={name} />
          <WeaponPicker name={name} />
        </>
      )}
      <AbilitySlots name={name} group="commands" />
      <AbilitySlots name={name} group="equipped" />
    </div>
  );
}

interface GroupProps {
  title: string;
  slots: readonly Slot[];
  name: Character;
  hasHint?: boolean;
}

function SlotGroup({ title, slots, name, hasHint }: GroupProps) {
  const { teamTexts } = useMessages();
  return (
    <section class={styles.group}>
      <h3>
        {title}
        {hasHint && <HintIcon title={title} text={teamTexts.statsHint} />}
      </h3>
      <div class={styles.slots}>
        {slots.map((slot) => (
          <SlotButton key={slot} slot={slot} name={name} />
        ))}
      </div>
    </section>
  );
}

/** The spell and the value of a slot. */
const slotView = (
  name: Character,
  slot: Slot,
  parts: ReturnType<typeof junctionsOf>['present'],
) => {
  const { junctions, stock } = parts;
  const stat = statOfSlot(slot);
  const spell = junctions[slot];
  const copies = spell ? (stock[spell] ?? 0) : 0;
  if (groupOfStat(stat) !== 'base')
    return { spell, copies, total: spell ? slotValue(spell, slot, copies) : 0 };
  const base = stat as BaseStat;
  const stats = statsOfMember(name, parts);
  return { spell, copies, total: shownStat(base, stats[base]) };
};

const directionOf = (change: number) => {
  if (!change) return undefined;
  return change > 0 ? 'up' : 'down';
};

function SlotButton({ slot, name }: { slot: Slot; name: Character }) {
  const messages = useMessages();
  const { formatChange, formatNumber } = useFormats();
  const { characters, spells, teamTexts, ui } = messages;
  const stat = statOfSlot(slot);
  const isBase = groupOfStat(stat) === 'base';
  const { slots } = kitOfMember(name);
  const { present, next } = junctionsOf(name);
  const isOpen = slots.includes(slot);
  const gain = heldGains.value[slot];
  const before = slotView(name, slot, present);
  const { spell, copies, total } = slotView(name, slot, next);
  const change = total - before.total;
  const isPreview = change !== 0 || spell !== before.spell;
  const isPercentage = !isBase || stat === BaseStat.eva;
  const value = `${formatNumber(total)}${isPercentage ? '%' : ''}`;
  const label = !isOpen
    ? `${fill(teamTexts.locked, { slot: slotName(messages, slot), name: characters[name] })}${isBase ? `, ${value}` : ''}`
    : fill(spell ? teamTexts.slotFilled : teamTexts.slotEmpty, {
        slot: slotName(messages, slot),
        spell: spell ? spells[spell] : '',
        copies,
        value,
      });
  return (
    <button
      type="button"
      class={styles.slot}
      data-slot={slot}
      data-locked={!isOpen || undefined}
      data-filled={spell !== undefined || undefined}
      data-gain={gain}
      data-preview={isPreview || undefined}
      data-direction={directionOf(change)}
      aria-pressed={isOpen ? teamSlot.value === slot : undefined}
      aria-disabled={!isOpen}
      aria-label={label}
      title={
        !isOpen
          ? label
          : before.spell && fill(ui.release, { spell: spells[before.spell] })
      }
      {...(isOpen ? targetOf(slotTarget(slot)) : {})}
      {...dragOf(
        before.spell && { kind: 'spell', name: before.spell, from: slot },
      )}
      onClick={() => {
        if (!isOpen || isClickOfDrag()) return;
        if (before.spell) {
          releaseTeamSlot(name, slot);
          return;
        }
        selectTeamSlot(slot);
        if (teamSlot.value) scrollToList();
      }}
    >
      <span class={styles.label}>{slotLabel(messages, slot)}</span>
      <span class={styles.value}>
        {spell && !isBase && (
          <EffectIcons spell={spell} stat={stat} variant="single" />
        )}
        {isBase || spell || change ? value : ''}
      </span>
      {change !== 0 && (
        <span class={styles.change}>{formatChange(change, stat)}</span>
      )}
      <span class={styles.spell}>
        {gain ? (
          <span class={styles.gain}>{teamTexts.gains[gain]}</span>
        ) : spell ? (
          `${spells[spell]} ×${copies}`
        ) : isOpen ? (
          ui.empty
        ) : (
          '–'
        )}
      </span>
    </button>
  );
}

/** The sum of the defenses. The attacks have only one slot, which shows its value. */
function Totals({ name, stat }: { name: Character; stat: Stat }) {
  const messages = useMessages();
  const { effects } = messages;
  const { present, next } = junctionsOf(name);
  const before = new Map(effectsWith(present.junctions, present.stock, stat));
  const after = new Map(effectsWith(next.junctions, next.stock, stat));
  const totals = [...new Set([...before.keys(), ...after.keys()])]
    .map((effect) => ({
      effect,
      previous: before.get(effect) ?? 0,
      value: after.get(effect) ?? 0,
    }))
    .filter(({ previous, value }) => previous > 0 || value > 0);
  if (!totals.length) return null;
  return (
    <ul class={styles.totals}>
      {totals.map(({ effect, previous, value }) => (
        <li key={effect} data-direction={directionOf(value - previous)}>
          <EffectIcon effect={effect} stat={stat} />
          {effects[effect]}
          <span>{effectText(messages, stat, value)}</span>
        </li>
      ))}
    </ul>
  );
}
