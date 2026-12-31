const placeOf = (hash: string) =>
  document.getElementById(decodeURIComponent(hash.slice(1)));

/** The hash can be a place of the page, for example a forest of the chocobo guide, and not an entry of a list. */
export const isPlaceInPage = (hash: string) => placeOf(hash) !== null;

// The browser restores the position of the document, but not the one of an element that moves.
const scroller = () => document.querySelector('main[data-scroll]');

/** Call it before the browser goes to a place of the page. */
export const recordScroll = () =>
  history.replaceState(
    { ...history.state, scrollTop: scroller()?.scrollTop },
    '',
  );

/** Shows the part of the page that the user saw in this history entry. */
export const restoreScroll = () => {
  const main = scroller();
  const top = history.state?.scrollTop;
  if (main && top !== undefined) main.scrollTop = top;
  else placeOf(location.hash)?.scrollIntoView();
};
