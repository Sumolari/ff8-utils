import { fill, slotName } from '@/i18n/format';
import { normalize } from '@/logic/search';
import { groupOfStat, type Slot, statOfSlot } from '@/logic/slots';
import { hasEffect } from '@/logic/spells';
import type { Character } from '@/logic/story';
import {
  canStock,
  MOST_COPIES,
  MOST_SPELLS,
  shownStat,
  slotValue,
  withJunction,
} from '@/logic/team';
import type { SpellName } from '@/models/spell';
import type { BaseStat } from '@/models/stat';
import { isClickOfDrag } from '@/state/drag';
import { isObtainable, isVisible } from '@/state/store';
import {
  addSpell,
  junctionToMember,
  kitOfMember,
  loadoutOf,
  memberTarget,
  releaseTeamSlot,
  setStock,
  shownMember,
  statsOfMember,
  teamSlot,
} from '@/state/team';
import { EffectIcons } from './effect-icons';
import { useFormats, useMessages } from './messages-context';
import { dragOf, targetOf } from './team-parts';
import styles from './team-spells.module.css';
import { useAlphabeticalSpells } from './use-alphabetical-spells';
import { useGoneHint } from './use-gone-hint';

/** The slot can close after the user selects it. */
const openSlot = () => {
  const slot = teamSlot.value;
  return slot && kitOfMember(shownMember.value).slots.includes(slot)
    ? slot
    : null;
};

/** The junctions and the copies that the member has with a spell in a slot. */
const withSpell = (name: Character, spell: SpellName, slot: Slot) => {
  const next = withJunction(
    { ...loadoutOf(name), junctions: kitOfMember(name).junctions },
    spell,
    slot,
  );
  return { junctions: next.junctions, stock: next.stock };
};

export function TeamSpells({ words }: { words: string }) {
  const messages = useMessages();
  const { characters, spells, teamTexts } = messages;
  const alphabetical = useAlphabeticalSpells();
  const member = shownMember.value;
  const name = characters[member];
  const loadout = loadoutOf(member);
  const slot = openSlot();
  const copiesOf = (spell: SpellName) => loadout.stock[spell] ?? MOST_COPIES;
  const found = alphabetical.filter(
    (spell) =>
      normalize(spells[spell]).includes(words) &&
      (!slot || hasEffect(spell, statOfSlot(slot))),
  );
  if (slot)
    found.sort(
      (a, b) =>
        slotValue(b, slot, copiesOf(b)) - slotValue(a, slot, copiesOf(a)),
    );
  const own = found.filter((spell) => spell in loadout.stock);
  const others = found.filter(
    (spell) => !(spell in loadout.stock) && isVisible(spell),
  );
  const count = Object.keys(loadout.stock).length;
  const isFull = count >= MOST_SPELLS;
  const rows = (list: SpellName[]) => (
    <ul class={styles.rows}>
      {list.map((spell) => (
        <SpellRow key={spell} spell={spell} slot={slot} member={member} />
      ))}
    </ul>
  );
  return (
    <>
      <p class={styles.hint} aria-live="polite">
        {isFull
          ? fill(teamTexts.full, { name, total: MOST_SPELLS })
          : slot
            ? fill(teamTexts.slotHint, {
                slot: slotName(messages, slot),
                name,
              })
            : teamTexts.spellHint}
      </p>
      <section class={styles.stock} {...targetOf(memberTarget(member))}>
        <h3>
          {teamTexts.stock}
          <small>
            {fill(teamTexts.stockCount, { count, total: MOST_SPELLS })}
          </small>
        </h3>
        {own.length ? (
          rows(own)
        ) : (
          <p class={styles.hint}>
            {count ? teamTexts.noStockFound : fill(teamTexts.noStock, { name })}
          </p>
        )}
      </section>
      <section>
        <h3>{teamTexts.others}</h3>
        {others.length ? (
          rows(others)
        ) : (
          <p class={styles.hint}>{teamTexts.noSpells}</p>
        )}
      </section>
    </>
  );
}

interface RowProps {
  spell: SpellName;
  slot: Slot | null;
  member: Character;
}

function SpellRow({ spell, slot, member }: RowProps) {
  const { spells, teamTexts } = useMessages();
  const goneHint = useGoneHint();
  const loadout = loadoutOf(member);
  const copies = loadout.stock[spell];
  const { junctions } = kitOfMember(member);
  const isCurrent = slot !== null && junctions[slot] === spell;
  const isJunctioned = Object.values(junctions).includes(spell);
  return (
    <li
      class={styles.row}
      data-spell={spell}
      data-gone={(!copies && !isObtainable(spell)) || undefined}
      data-junctioned={isJunctioned || undefined}
    >
      <button
        type="button"
        class={styles.spell}
        title={goneHint(spell)}
        aria-pressed={slot ? isCurrent : undefined}
        disabled={!canStock(loadout, spell)}
        {...dragOf({ kind: 'spell', name: spell })}
        onClick={() => {
          if (isClickOfDrag()) return;
          if (!slot) addSpell(member, spell);
          else if (isCurrent) releaseTeamSlot(member, slot);
          else junctionToMember(member, spell, slot);
        }}
      >
        <span class={styles.name}>{spells[spell]}</span>
        {slot && <Result spell={spell} slot={slot} member={member} />}
      </button>
      <input
        type="number"
        inputmode="numeric"
        min={0}
        max={MOST_COPIES}
        class={styles.copies}
        aria-label={fill(teamTexts.copiesOf, { spell: spells[spell] })}
        placeholder="0"
        value={copies ?? ''}
        disabled={!canStock(loadout, spell)}
        // A row with 0 copies leaves the inventory, so the value changes only when the user completes it.
        onChange={({ currentTarget }) => {
          const next = Math.trunc(Number(currentTarget.value) || 0);
          setStock(member, spell, Math.min(MOST_COPIES, Math.max(0, next)));
          currentTarget.value = String(loadoutOf(member).stock[spell] ?? '');
        }}
      />
    </li>
  );
}

/** The value of the stat with the spell, and if it is better than the present one. */
function Result({ spell, slot, member }: RowProps & { slot: Slot }) {
  const { formatNumber } = useFormats();
  const stat = statOfSlot(slot);
  const copies = loadoutOf(member).stock[spell] ?? MOST_COPIES;
  if (groupOfStat(stat) !== 'base')
    return (
      <span class={styles.result}>
        <EffectIcons spell={spell} stat={stat} variant="row" />
        {slotValue(spell, slot, copies)}%
      </span>
    );
  const base = stat as BaseStat;
  const before = statsOfMember(member)[base];
  const after = statsOfMember(member, withSpell(member, spell, slot))[base];
  const direction = after === before ? '' : after > before ? '▲' : '▼';
  return (
    <span
      class={styles.result}
      data-direction={direction && (after > before ? 'up' : 'down')}
    >
      <span aria-hidden="true">{direction}</span>
      {formatNumber(shownStat(base, after))}
      {stat === 'eva' && '%'}
    </span>
  );
}
