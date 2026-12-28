import { useComputed } from '@preact/signals';
import { PATHS } from '@/i18n/routes';
import { statOfSpell } from '@/logic/junctions';
import { barWidths } from '@/logic/spell-bars';
import { hasEffect, isPercentage } from '@/logic/spells';
import { RANKING } from '@/logic/spells.build';
import type { SpellName } from '@/models/spell';
import { ALL_STATS, type Stat } from '@/models/stat';
import {
  isObtainable,
  isVisible,
  junctions,
  layout,
  spellDetail,
} from '@/state/store';
import { Bar } from './bar';
import styles from './best-page.module.css';
import { EffectIcons } from './effect-icons';
import { useFormats, useMessages, usePage } from './messages-context';
import { SpellPanel } from './spell-panel';
import { Window } from './window';

// The screen shows fewer, because the number depends on its height (best-page.module.css).
const MAX_SPELLS = 12;

export function BestPage() {
  const { ui } = useMessages();
  return (
    <main class={styles.page}>
      <div class={styles.scroller} data-scroll="y">
        <div class={styles.lists}>
          {ALL_STATS.map((stat) => (
            <BestList key={stat} stat={stat} />
          ))}
        </div>
      </div>
      <Window title={ui.spell} class={styles.panel}>
        <SpellPanel />
      </Window>
    </main>
  );
}

function BestList({ stat }: { stat: Stat }) {
  const { language, messages } = usePage();
  const { stats, ui } = messages;
  const best = RANKING[stat]
    .filter(
      (spell) =>
        isVisible(spell) && isObtainable(spell) && hasEffect(spell, stat),
    )
    .slice(0, MAX_SPELLS);
  return (
    <Window title={stats[stat].full} class={styles.list}>
      {!best.length && <p class={styles.none}>{ui.noObtainable}</p>}
      <ol>
        {best.map((spell, index) => (
          <BestSpell key={spell} spell={spell} stat={stat} rank={index + 1} />
        ))}
      </ol>
      <a
        class={styles.showAll}
        href={`${PATHS[language].spellList}#${stat}`}
        aria-label={`${ui.showAll}: ${stats[stat].full}`}
      >
        {ui.showAll}
      </a>
    </Window>
  );
}

interface BestSpellProps {
  spell: SpellName;
  stat: Stat;
  rank: number;
}

function BestSpell({ spell, stat, rank }: BestSpellProps) {
  const { spells } = useMessages();
  const { formatValue } = useFormats();
  const isSelected = useComputed(() => spellDetail.shown.value === spell).value;
  const isLocked = useComputed(() => spellDetail.locked.value === spell).value;
  const usedStat = useComputed(() => statOfSpell(junctions.value, spell)).value;
  return (
    <li>
      <button
        type="button"
        class={styles.spell}
        data-selected={isSelected || undefined}
        data-junctioned={usedStat === stat || undefined}
        data-in-other-slot={(usedStat && usedStat !== stat) || undefined}
        aria-pressed={layout.value === 'phone' ? undefined : isLocked}
        onPointerEnter={({ pointerType }) => {
          if (pointerType === 'mouse') spellDetail.preview(spell);
        }}
        onClick={() => spellDetail.toggleLock(spell)}
      >
        <span class={styles.rank}>{rank}</span>
        <span class={styles.name}>{spells[spell]}</span>
        <EffectIcons spell={spell} stat={stat} variant="best" />
        <span
          class={styles.value}
          data-percentage={isPercentage(stat) || undefined}
        >
          {formatValue(spell, stat)}
        </span>
        {isPercentage(stat) && (
          <Bar {...barWidths(spell, stat)} class={styles.bar} />
        )}
      </button>
    </li>
  );
}
