import scenesJson from '@/data/scenes.json';
import { ofEdition } from './edition';
import { type Scene, zoneOf } from './zones';

const data = ofEdition('scenes', scenesJson);

export const SCENES = data as unknown as Record<string, Scene>;

/** The pictures of a zone to which no exit leads from this picture, also through other pictures of the zone. */
export const separateScenes = (zone: number, from: string): string[] => {
  const { scenes = [] } = zoneOf(zone);
  const found = new Set([from]);
  for (const scene of found)
    for (const { to } of SCENES[scene].exits)
      if (to && scenes.includes(to)) found.add(to);
  return scenes.filter((scene) => !found.has(scene));
};
