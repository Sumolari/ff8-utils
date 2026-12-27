import { useSignal } from '@preact/signals';
import { useId, useRef } from 'preact/hooks';
import { useStoryName } from '@/i18n/story-name';
import { showSpoilers, storyPoint } from '@/state/store';
import {
  acceptOffer,
  fileOfTeam,
  linkOfBuild,
  offeredBuild,
  offerOpen,
  shareOpen,
} from '@/state/team';
import { DialogActions, DialogWindow } from './dialog-window';
import { useMessages } from './messages-context';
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

/** The question before a build of a link or of a file replaces the present one. */
export function OfferDialog() {
  const { teamTexts, ui } = useMessages();
  const storyName = useStoryName();
  const build = offeredBuild.value;
  const isLater = build !== null && build.story > storyPoint.value;
  const isSecret = isLater && !showSpoilers.value;
  return (
    <DialogWindow open={offerOpen} title={teamTexts.offerTitle}>
      {build ? (
        <>
          <p>{teamTexts.offerText}</p>
          <p>
            {isSecret
              ? teamTexts.offerSpoiler
              : `${ui.story}: ${storyName(build.story)}`}
          </p>
        </>
      ) : (
        <p role="alert">{teamTexts.badBuild}</p>
      )}
      <DialogActions autofocus>
        {build && (
          <button
            type="button"
            class="button button-main"
            onClick={acceptOffer}
          >
            {teamTexts.accept}
          </button>
        )}
      </DialogActions>
    </DialogWindow>
  );
}
