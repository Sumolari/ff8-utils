import { fill } from '@/i18n/format';
import { useStoryName } from '@/i18n/story-name';
import { isLevel } from '@/logic/levels';
import type { Character } from '@/logic/story';
import {
  activeFighters,
  canFight,
  isEventHidden,
  members,
  parties,
  party,
  partyEvent,
  partyLevels,
  revealEvent,
  revealedEvents,
  setFighter,
  setLevel,
  showSpoilers,
  situation,
  storyPoint,
} from '@/state/store';
import { useMessages } from './messages-context';
import styles from './party-levels.module.css';

export function PartyLevels() {
  const { ui } = useMessages();
  const { average } = situation.value;
  return (
    <section class={styles.party}>
      <h3>{ui.party}</h3>
      <p class={styles.hint}>{ui.partyHint}</p>
      {parties.value.length > 1 && <PartyPicker />}
      <ul class={styles.members}>
        {members.value.map((name) => (
          <Member key={name} name={name} />
        ))}
      </ul>
      <p aria-live="polite">
        {average === null
          ? ui.noAverage
          : fill(ui.averageLevel, { level: average })}
      </p>
    </section>
  );
}

function Member({ name }: { name: Character }) {
  const { characters, ui } = useMessages();
  const level = partyLevels.value[name];
  return (
    <li class={styles.member}>
      <label>
        <input
          type="checkbox"
          checked={activeFighters.value.includes(name)}
          disabled={!canFight(name)}
          onChange={({ currentTarget }) =>
            setFighter(name, currentTarget.checked)
          }
        />
        <Portrait name={name} />
        {characters[name]}
      </label>
      <input
        type="number"
        inputmode="numeric"
        min={1}
        max={100}
        class={styles.level}
        aria-label={fill(ui.levelOf, { name: characters[name] })}
        placeholder={ui.levelShort}
        value={level ?? ''}
        onInput={({ currentTarget: { value, valueAsNumber } }) => {
          if (isLevel(valueAsNumber)) setLevel(name, valueAsNumber);
          else if (value === '') setLevel(name, null);
        }}
        onBlur={({ currentTarget }) => {
          currentTarget.value = String(partyLevels.value[name] ?? '');
        }}
      />
    </li>
  );
}

/** The same story point can have several parties, and the levels need only one. */
function PartyPicker() {
  const { characters, ui } = useMessages();
  const storyName = useStoryName();
  const isHidden = (event: number) =>
    event !== storyPoint.value && isEventHidden(event);
  /** The members are a spoiler too. */
  const hasPortraits = (event: number) =>
    showSpoilers.value ||
    revealedEvents.value.has(event) ||
    party.value.from === event;
  return (
    <fieldset class={styles.parties}>
      <legend>{ui.partyEvent}</legend>
      <p class={styles.hint}>{ui.partyEventHint}</p>
      {parties.value.map(({ from, members }, number) => (
        <div key={from} class={styles.option}>
          <label>
            <input
              type="radio"
              name="party"
              checked={party.value.from === from}
              onChange={() => {
                partyEvent.value = from;
              }}
            />
            <span class={styles.event}>
              {hasPortraits(from) && (
                <span class={styles.portraits}>
                  {members.map((name) => (
                    <Portrait key={name} name={name} label={characters[name]} />
                  ))}
                </span>
              )}
              {isHidden(from) ? (
                <>
                  <span class="visually-hidden">
                    {fill(ui.hiddenParty, { number: number + 1 })}
                  </span>
                  <span class="hidden-name" />
                </>
              ) : from === storyPoint.value ? (
                ui.selectedPoint
              ) : (
                storyName(from)
              )}
            </span>
          </label>
          {isHidden(from) && (
            <button
              type="button"
              class={`button ${styles.show}`}
              onClick={() => revealEvent(from)}
            >
              {ui.showParty}
            </button>
          )}
        </div>
      ))}
    </fieldset>
  );
}

function Portrait({ name, label = '' }: { name: Character; label?: string }) {
  return (
    <img
      src={`/portraits/${name}.png`}
      width={32}
      height={48}
      alt={label}
      title={label || undefined}
      class={styles.portrait}
    />
  );
}
