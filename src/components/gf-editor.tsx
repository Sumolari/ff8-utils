import {
  ABILITIES,
  abilitiesByKind,
  type GfName,
} from '@/logic/guardian-forces';
import { abilitiesOf, allAbilities } from '@/logic/team';
import {
  abilityPickerOpen,
  editedGf,
  forgetChanges,
  gfAbilities,
  gfEditorOpen,
  missingGfs,
  setAbilities,
  setGfMissing,
  setLearned,
} from '@/state/team';
import { ABILITY_ICONS, GfThumbnail } from './ability-name';
import { AbilityPicker } from './ability-picker';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import styles from './gf-editor.module.css';
import { ItemIcon } from './item-icon';
import { useMessages } from './messages-context';
import pageStyles from './team-page.module.css';

/** The dialog in which the user selects the abilities that a Guardian Force learned. */
export function GfEditor() {
  const { guardianForces } = useMessages();
  const gf = editedGf.value;
  return (
    <>
      <DialogWindow
        open={gfEditorOpen}
        title={gf ? guardianForces[gf] : ''}
        class={`${styles.dialog} ${pageStyles.fields}`}
      >
        {gf && <Editor gf={gf} />}
        <DialogActions />
      </DialogWindow>
      {gf && <AbilityPicker gf={gf} />}
    </>
  );
}

function Editor({ gf }: { gf: GfName }) {
  const { gfTexts, teamTexts } = useMessages();
  const learned = abilitiesOf(gf, gfAbilities.value);
  const own = allAbilities(gf);
  const isMissing = missingGfs.value.has(gf);
  const others = learned.filter((id) => !own.includes(id));
  const groups = abilitiesByKind(
    ABILITIES.filter(({ id }) => own.includes(id)),
  );
  return (
    <>
      <div class={styles.head}>
        <GfThumbnail name={gf} />
        <label class={styles.option}>
          <input
            type="checkbox"
            checked={!isMissing}
            onChange={({ currentTarget }) =>
              setGfMissing(gf, !currentTarget.checked)
            }
          />
          {teamTexts.haveIt}
        </label>
        <span class={styles.count}>
          {learned.length}/{Math.max(learned.length, own.length)}
        </span>
      </div>
      <div class={styles.actions}>
        <button
          type="button"
          class="button"
          onClick={() => setAbilities(gf, [...own, ...others])}
        >
          {teamTexts.learnAll}
        </button>
        <button type="button" class="button" onClick={() => forgetChanges(gf)}>
          {teamTexts.learnFirst}
        </button>
        <button
          type="button"
          class="button"
          onClick={() => setAbilities(gf, [])}
        >
          {teamTexts.learnNone}
        </button>
      </div>
      <DialogBody class={styles.body}>
        <p class={styles.hint}>{teamTexts.editorHint}</p>
        {groups.map(({ kind, entries }) => (
          <fieldset key={kind} class={styles.group}>
            <legend>
              <ItemIcon name={ABILITY_ICONS[kind]} />
              {gfTexts.kinds[kind]}
            </legend>
            <div class={styles.options}>
              {entries.map(({ id }) => (
                <AbilityOption
                  key={id}
                  gf={gf}
                  id={id}
                  isLearned={learned.includes(id)}
                />
              ))}
            </div>
          </fieldset>
        ))}
        <fieldset class={styles.group}>
          <legend>{teamTexts.withItem}</legend>
          <div class={styles.options}>
            {others.map((id) => (
              <AbilityOption key={id} gf={gf} id={id} isLearned />
            ))}
          </div>
          <button
            type="button"
            class={`button ${styles.add}`}
            aria-haspopup="dialog"
            onClick={() => {
              abilityPickerOpen.value = true;
            }}
          >
            {teamTexts.addAbility}
          </button>
        </fieldset>
      </DialogBody>
    </>
  );
}

function AbilityOption({
  gf,
  id,
  isLearned,
}: {
  gf: GfName;
  id: number;
  isLearned: boolean;
}) {
  const { abilities, abilityDescriptions } = useMessages();
  return (
    <label class={styles.option} title={abilityDescriptions[id]}>
      <input
        type="checkbox"
        checked={isLearned}
        onChange={({ currentTarget }) =>
          setLearned(gf, id, currentTarget.checked)
        }
      />
      {abilities[id]}
    </label>
  );
}
