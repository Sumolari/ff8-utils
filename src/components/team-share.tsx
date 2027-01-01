import { useSignal } from '@preact/signals';
import { useId, useRef } from 'preact/hooks';
import { fill } from '@/i18n/format';
import { discOf } from '@/logic/story';
import { storyQuestionOpen } from '@/state/store';
import {
  acceptOffer,
  acceptOfferUntilPossible,
  acceptOfferWithSpoilers,
  closeOffer,
  fileOfTeam,
  firstOfferPoint,
  isOfferPossible,
  isPickingForOffer,
  linkOfBuild,
  offeredBuild,
  offerNeedsStory,
  offerOpen,
  pickStoryForOffer,
  shareOpen,
  stopPickingForOffer,
} from '@/state/team';
import { DialogActions, DialogBody, DialogWindow } from './dialog-window';
import { useMessages } from './messages-context';
import questionStyles from './story-question.module.css';
import { PointStep, StepText } from './story-step';
import pageStyles from './team-page.module.css';
import styles from './team-share.module.css';

export function ShareDialog() {
  const { teamTexts } = useMessages();
  return (
    <DialogWindow
      open={shareOpen}
      title={teamTexts.shareTitle}
      class={pageStyles.fields}
    >
      <Share />
    </DialogWindow>
  );
}

function Share() {
  const { teamTexts } = useMessages();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const message = useSignal('');
  const link = linkOfBuild(`${location.origin}${location.pathname}`);
  const copy = async () => {
    try {
      // The browser has no clipboard on an address without HTTPS.
      await navigator.clipboard.writeText(link);
      message.value = teamTexts.copied;
    } catch {
      input.current?.select();
      message.value = teamTexts.copyFailed;
    }
  };
  const download = () => {
    const address = URL.createObjectURL(
      new Blob([fileOfTeam()], { type: 'application/json' }),
    );
    const anchor = document.createElement('a');
    anchor.href = address;
    anchor.download = `${teamTexts.fileName}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(address));
  };
  return (
    <>
      <p>{teamTexts.shareHint}</p>
      <label for={id}>{teamTexts.link}</label>
      <input
        ref={input}
        id={id}
        readOnly
        class={styles.link}
        value={link}
        onFocus={({ currentTarget }) => currentTarget.select()}
      />
      <p role="status" class={styles.message}>
        {message.value}
      </p>
      <DialogActions>
        <button type="button" class="button" onClick={download}>
          {teamTexts.download}
        </button>
        <button type="button" class="button button-main" onClick={copy}>
          {teamTexts.copy}
        </button>
      </DialogActions>
    </>
  );
}

const offerDialog = {
  get value() {
    return offerOpen.value;
  },
  set value(isOpen) {
    if (!isOpen) closeOffer();
  },
};

/** The question before a build of a link or of a file replaces the present one. */
export function OfferDialog() {
  const { teamTexts, ui } = useMessages();
  const isPicking = isPickingForOffer.value;
  return (
    <DialogWindow
      open={offerDialog}
      title={isPicking ? ui.story : teamTexts.offerTitle}
      class={questionStyles.dialog}
    >
      {isPicking ? <OfferPoint /> : <Offer />}
    </DialogWindow>
  );
}

function OfferPoint() {
  const { teamTexts } = useMessages();
  return (
    <PointStep onBack={stopPickingForOffer} onConfirm={() => acceptOffer()}>
      <p role="status" class={questionStyles.warning}>
        {!isOfferPossible.value && teamTexts.notPossibleHere}
      </p>
    </PointStep>
  );
}

function Offer() {
  const { teamTexts } = useMessages();
  if (!offeredBuild.value)
    return (
      <>
        <p role="alert">{teamTexts.badBuild}</p>
        <DialogActions autofocus />
      </>
    );
  if (offerNeedsStory.value) return <OfferStory />;
  return (
    <>
      <p>{teamTexts.offerText}</p>
      <DialogActions autofocus>
        <button
          type="button"
          class="button button-main"
          onClick={() => acceptOffer()}
        >
          {teamTexts.accept}
        </button>
      </DialogActions>
    </>
  );
}

/** The team can be from a part of the story that the user does not know. */
function OfferStory() {
  const { teamTexts } = useMessages();
  return (
    <>
      <DialogBody>
        <StepText>
          {storyQuestionOpen.value
            ? teamTexts.offerWithoutPoint
            : teamTexts.offerNotPossible}
        </StepText>
        <p class={questionStyles.text}>{teamTexts.offerText}</p>
        <div class={questionStyles.choices}>
          <button
            type="button"
            class="button"
            onClick={acceptOfferUntilPossible}
          >
            {fill(teamTexts.untilPossible, {
              disc: discOf(firstOfferPoint.value),
            })}
          </button>
          <button type="button" class="button" onClick={pickStoryForOffer}>
            {teamTexts.pickPoint}
          </button>
          <button
            type="button"
            class="button"
            onClick={acceptOfferWithSpoilers}
          >
            {teamTexts.withSpoilers}
          </button>
        </div>
      </DialogBody>
      <DialogActions />
    </>
  );
}
