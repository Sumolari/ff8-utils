// The points of the story at which the player can have the team of a build.
import { isGfAt } from './availability';
import type { Build } from './build-code';
import { ALL_POINTS, type Party, partiesAt } from './story';
import { isLoadoutEmpty } from './team';

/** The members and the Guardian Forces that the build shows at its own point. */
const teamOf = ({ fighters, members, missing, party, story }: Build) => {
  const parties = partiesAt(story);
  const present = parties.find(({ from }) => from === party) ?? parties[0];
  const names = present.members.filter((name) => {
    const loadout = members[name];
    return fighters.includes(name) || (loadout && !isLoadoutEmpty(loadout));
  });
  const gfs = names
    .flatMap((name) => members[name]?.gfs ?? [])
    .filter((gf) => isGfAt(gf, story) && !missing.includes(gf));
  return { names, gfs };
};

/** The party of a story point that has the team of the build, if the player can have it. */
export const partyForBuild = (
  build: Build,
  story: number,
): Party | undefined => {
  const { names, gfs } = teamOf(build);
  if (!gfs.every((gf) => isGfAt(gf, story))) return undefined;
  const parties = partiesAt(story).filter(({ members }) =>
    names.every((name) => members.includes(name)),
  );
  return parties.find(({ from }) => from === build.party) ?? parties[0];
};

/** It always contains the point of the build. */
export const pointsForBuild = (build: Build) =>
  ALL_POINTS.filter((story) => partyForBuild(build, story));
