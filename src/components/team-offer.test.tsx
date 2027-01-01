import { act, screen } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { type Build, codeOfBuild, parseBuild } from '@/logic/build-code';
import { partyForBuild, pointsForBuild } from '@/logic/build-story';
import { LAST_POINT } from '@/logic/story';
import { STORAGE_KEY, STORY_CONFIRMED_KEY } from '@/state/browser';
import {
  members,
  selectStory,
  showSpoilers,
  storyPoint,
  storyQuestionOpen,
} from '@/state/store';
import { loadouts, offerHash, undo } from '@/state/team';
import { renderPage } from '@/test/render';

/** Seifer is in the party only at the start of disc 1. */
const EXAM = parseBuild({
  story: 65,
  fighters: ['squall', 'zell', 'seifer'],
  members: { squall: { gfs: ['ifrit'] } },
});
const ALL_TEAM = parseBuild({
  story: LAST_POINT,
  fighters: ['squall', 'rinoa', 'irvine'],
  members: { squall: { gfs: ['ifrit'] } },
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const offer = (build: Build, state?: object) => {
  if (state) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  else localStorage.removeItem(STORY_CONFIRMED_KEY);
  const page = renderPage('team');
  act(() => offerHash(`build-${codeOfBuild(build)}`));
  return page;
};
const until = () => button(/until this team is possible/);

describe('the points of a build', () => {
  it('have all the members and Guardian Forces', () => {
    expect(pointsForBuild(EXAM)).toEqual([24, 65, 92]);
    expect(pointsForBuild(ALL_TEAM)).toContain(LAST_POINT);
    expect(pointsForBuild(ALL_TEAM)[0]).toBeGreaterThanOrEqual(315);
  });

  it('ignore what the build does not show at its own point', () => {
    const build = parseBuild({
      story: 65,
      members: {
        squall: { gfs: ['ifrit', 'eden'] },
        edea: { gfs: ['shiva'] },
      },
    });
    expect(partyForBuild(build, 65)).toBeDefined();
  });
});

describe('a shared build', () => {
  it('keeps a story point at which the team is possible', async () => {
    const { user } = offer(EXAM, { story: 92, spoilers: false });
    await user.click(button('Use this build'));
    expect(storyPoint.value).toBe(92);
    expect(members.value).toContain('seifer');
    expect(loadouts.value.squall?.gfs).toEqual(['ifrit']);
    expect(showSpoilers.value).toBe(false);
  });

  it('asks a user without a story point, in one dialog only', async () => {
    const { user } = offer(ALL_TEAM);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await user.click(until());
    expect(storyPoint.value).toBe(pointsForBuild(ALL_TEAM)[0]);
    expect(showSpoilers.value).toBe(false);
    expect(storyQuestionOpen.value).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(undo);
    expect(storyPoint.value).toBe(pointsForBuild(ALL_TEAM)[0]);
    expect(loadouts.value).toEqual({});
  });

  it('asks the first question when the user closes the offer', async () => {
    const { user } = offer(ALL_TEAM);
    await user.click(button('I want to select my story point'));
    await user.click(button('Back'));
    await user.click(button('Close'));
    expect(loadouts.value).toEqual({});
    expect(
      screen.getByRole('dialog', { name: 'Do you want to see all the story?' }),
    ).toBeInTheDocument();
  });

  it('goes to the next point with the team, and not back', async () => {
    const { user } = offer(ALL_TEAM, { story: 395 });
    await user.click(until());
    expect(storyPoint.value).toBeGreaterThan(395);
    expect(members.value).toEqual(
      expect.arrayContaining(['squall', 'rinoa', 'irvine']),
    );
  });

  it('shows all the site', async () => {
    const { user } = offer(ALL_TEAM, { story: 65, spoilers: false });
    await user.click(button(/^Show all the site/));
    expect(storyPoint.value).toBe(LAST_POINT);
    expect(showSpoilers.value).toBe(true);
  });

  it('shows a team that does not last at its last point', async () => {
    const { user } = offer(EXAM, { story: LAST_POINT });
    await user.click(button(/^Show all the site/));
    expect(storyPoint.value).toBe(92);
    expect(members.value).toContain('seifer');
  });

  it('lets the user select a point, and warns if the team is not possible', async () => {
    const { user } = offer(ALL_TEAM);
    await user.click(button('I want to select my story point'));
    expect(storyPoint.value).toBe(0);
    expect(showSpoilers.value).toBe(false);
    const warning = () =>
      screen.queryByText(/^You cannot have all this team at this point/);
    expect(warning()).toBeInTheDocument();
    act(() => selectStory(LAST_POINT));
    expect(warning()).toBeNull();
    act(() => selectStory(65));
    await user.click(button('Confirm'));
    expect(storyPoint.value).toBe(65);
    expect(storyQuestionOpen.value).toBe(false);
    expect(loadouts.value.squall?.gfs).toEqual(['ifrit']);
  });

  it('gives the previous point back after "Back"', async () => {
    const { user } = offer(ALL_TEAM, { story: 65 });
    await user.click(button('I want to select my story point'));
    act(() => selectStory(117));
    await user.click(button('Back'));
    expect(storyPoint.value).toBe(65);
    expect(showSpoilers.value).toBe(true);
  });
});
