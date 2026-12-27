import { useRef } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { ALL_SLOTS } from '@/logic/slots';
import type { Character } from '@/logic/story';
import { canFight, members, parties } from '@/state/store';
import {
  clearBuild,
  isBuildEmpty,
  isLastBattle,
  kitOfMember,
  loadoutOf,
  mainMembers,
  memberTarget,
  offerFile,
  ownGfs,
  previousBuild,
  selectMember,
  setMain,
  shareOpen,
  shownMember,
  suggest,
  undo,
} from '@/state/team';
import { GfThumbnail } from './ability-name';
import { useMessages } from './messages-context';
import { HintIcon } from './panel-group';
import { PartyPicker } from './party-levels';
import { Portrait } from './portrait';
import styles from './team-members.module.css';
import { targetOf } from './team-parts';
import { Window } from './window';

export function TeamMembers() {
  const { teamTexts } = useMessages();
  return (
    <Window title={teamTexts.team} class={styles.team}>
      <Toolbar />
      {parties.value.length > 1 && <PartyPicker />}
      <ul class={styles.members}>
        {members.value.map((name) => (
          <Member key={name} name={name} />
        ))}
      </ul>
    </Window>
  );
}

function Toolbar() {
  const { teamTexts } = useMessages();
  const hasGfs = ownGfs.value.length > 0;
  return (
    <div class={styles.toolbar}>
      <button
        type="button"
        class="button button-main"
        disabled={!hasGfs}
        onClick={() => suggest(mainMembers.value)}
      >
        {teamTexts.suggestMain}
      </button>
      {isLastBattle.value && (
        <button
          type="button"
          class="button button-main"
          disabled={!hasGfs}
          onClick={() => suggest(members.value)}
        >
          {teamTexts.suggestAll}
        </button>
      )}
      <HintIcon title={teamTexts.suggestMain} text={teamTexts.suggestHint} />
      <div class={styles.file}>
        {previousBuild.value && (
          <button type="button" class="button" onClick={undo}>
            {teamTexts.undo}
          </button>
        )}
        <button
          type="button"
          class="button"
          aria-haspopup="dialog"
          onClick={() => {
            shareOpen.value = true;
          }}
        >
          {teamTexts.share}
        </button>
        <FileButton />
        <button
          type="button"
          class={`button ${styles.clear}`}
          disabled={isBuildEmpty.value}
          onClick={clearBuild}
        >
          {teamTexts.clear}
        </button>
      </div>
    </div>
  );
}

function FileButton() {
  const { teamTexts } = useMessages();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        class="button"
        onClick={() => input.current?.click()}
      >
        {teamTexts.openFile}
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label={teamTexts.openFile}
        hidden
        onChange={async ({ currentTarget }) => {
          const [file] = currentTarget.files ?? [];
          // The same file can be opened again.
          const text = await file?.text();
          currentTarget.value = '';
          if (text !== undefined) offerFile(text);
        }}
      />
    </>
  );
}

function Member({ name }: { name: Character }) {
  const { characters, guardianForces, teamTexts } = useMessages();
  const { gfs } = loadoutOf(name);
  const { slots } = kitOfMember(name);
  const main = mainMembers.value;
  const isMain = main.includes(name);
  return (
    <li
      class={styles.member}
      data-selected={shownMember.value === name || undefined}
      {...targetOf(memberTarget(name))}
    >
      <button
        type="button"
        class={styles.select}
        aria-pressed={shownMember.value === name}
        onClick={() => selectMember(name)}
      >
        <Portrait name={name} class={styles.portrait} />
        <span class={styles.name}>
          {characters[name]}
          <small>
            {fill(teamTexts.slotsOpen, {
              count: slots.length,
              total: ALL_SLOTS.length,
            })}
          </small>
        </span>
        <span class={styles.gfs}>
          {gfs.map((gf) => (
            <span key={gf} title={guardianForces[gf]}>
              <GfThumbnail name={gf} />
              <span class="visually-hidden">{guardianForces[gf]}</span>
            </span>
          ))}
          {!gfs.length && <small>{teamTexts.noGfs}</small>}
        </span>
      </button>
      {members.value.length > 3 && (
        <label class={styles.main} title={teamTexts.mainHint}>
          <input
            type="checkbox"
            checked={isMain}
            disabled={
              isMain ? main.length === 1 : main.length > 2 || !canFight(name)
            }
            onChange={({ currentTarget }) =>
              setMain(name, currentTarget.checked)
            }
          />
          <span>
            {teamTexts.main}
            <span class="visually-hidden">: {characters[name]}</span>
          </span>
        </label>
      )}
    </li>
  );
}
