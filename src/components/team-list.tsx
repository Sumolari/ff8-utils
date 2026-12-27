import { useSignal } from '@preact/signals';
import { fill } from '@/i18n/format';
import { normalize } from '@/logic/search';
import { listShown, showList, shownMember } from '@/state/team';
import { useMessages } from './messages-context';
import { TeamAbilities } from './team-abilities';
import { LIST_ID } from './team-parts';
import { TeamSpells } from './team-spells';
import styles from './team-spells.module.css';
import { Window } from './window';

/** The spells or the abilities that the user can give to the shown member. */
export function TeamList() {
  const { characters, teamTexts } = useMessages();
  const query = useSignal('');
  const isSpells = listShown.value === 'spells';
  const name = characters[shownMember.value];
  const words = normalize(query.value.trim());
  const search = isSpells ? teamTexts.search : teamTexts.searchLearned;
  return (
    <Window
      title={fill(isSpells ? teamTexts.spells : teamTexts.abilitiesOfMember, {
        name,
      })}
      class={styles.window}
    >
      <div id={LIST_ID} class={styles.head}>
        <input
          type="search"
          class={styles.search}
          aria-label={search}
          placeholder={search}
          value={query.value}
          onInput={({ currentTarget }) => {
            query.value = currentTarget.value;
          }}
        />
        <button
          type="button"
          class="button"
          onClick={() => showList(isSpells ? 'abilities' : 'spells')}
        >
          {isSpells ? teamTexts.showAbilities : teamTexts.showSpells}
        </button>
      </div>
      <div
        key={listShown.value}
        class={styles.list}
        data-scroll="y"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys scroll it when it has the focus.
        tabIndex={0}
      >
        {isSpells ? (
          <TeamSpells words={words} />
        ) : (
          <TeamAbilities words={words} />
        )}
      </div>
    </Window>
  );
}
