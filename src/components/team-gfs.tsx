import { fill } from '@/i18n/format';
import type { GfName } from '@/logic/guardian-forces';
import { abilitiesOf, allAbilities } from '@/logic/team';
import { isClickOfDrag } from '@/state/drag';
import {
  gfAbilities,
  gfsAtPoint,
  linkGf,
  missingGfs,
  openGfEditor,
  ownerOf,
  ownGfs,
  shownMember,
  teachAll,
} from '@/state/team';
import { GfThumbnail } from './ability-name';
import { useMessages } from './messages-context';
import { Portrait } from './portrait';
import styles from './team-gfs.module.css';
import { dragOf } from './team-parts';
import { Window } from './window';

export function TeamGfs() {
  const { characters, teamTexts } = useMessages();
  const name = characters[shownMember.value];
  const entries = [
    ...ownGfs.value,
    ...gfsAtPoint.value.filter((gf) => missingGfs.value.has(gf)),
  ];
  return (
    <Window title={teamTexts.gfs} class={styles.window}>
      {entries.length ? (
        <>
          <p class={styles.hint}>
            <span class="for-mouse">{fill(teamTexts.gfHint, { name })}</span>
            <span class="for-touch">
              {fill(teamTexts.gfsTouchHint, { name })}
            </span>
          </p>
          <ul class={styles.list} data-scroll="y">
            {entries.map((gf) => (
              <GfRow key={gf} gf={gf} />
            ))}
          </ul>
          <button type="button" class="button" onClick={teachAll}>
            {teamTexts.teachAll}
          </button>
        </>
      ) : (
        <p role="status" class="empty">
          {teamTexts.noAvailable}
        </p>
      )}
    </Window>
  );
}

function GfRow({ gf }: { gf: GfName }) {
  const { characters, guardianForces, teamTexts } = useMessages();
  const owner = ownerOf(gf);
  const isMissing = missingGfs.value.has(gf);
  const isOwn = owner === shownMember.value;
  const name = guardianForces[gf];
  const count = abilitiesOf(gf, gfAbilities.value).length;
  const total = Math.max(count, allAbilities(gf).length);
  const label = owner
    ? fill(teamTexts.ownedBy, { gf: name, name: characters[owner] })
    : fill(teamTexts.free, { gf: name });
  return (
    <li class={styles.row} data-dim={isMissing || undefined}>
      <button
        type="button"
        class={styles.gf}
        aria-pressed={isOwn}
        aria-label={isMissing ? undefined : label}
        disabled={isMissing}
        {...dragOf(isMissing ? undefined : { kind: 'gf', name: gf })}
        onClick={() => {
          if (!isClickOfDrag()) linkGf(gf, isOwn ? null : shownMember.value);
        }}
      >
        <GfThumbnail name={gf} />
        <span class={styles.name}>
          {name}
          {isMissing && <small>{teamTexts.notOwned}</small>}
        </span>
        {owner && <Portrait name={owner} class={styles.owner} />}
      </button>
      <button
        type="button"
        class={styles.abilities}
        aria-haspopup="dialog"
        aria-label={fill(teamTexts.abilitiesOf, { gf: name, count, total })}
        onClick={() => openGfEditor(gf)}
      >
        {count}/{total}
      </button>
    </li>
  );
}
