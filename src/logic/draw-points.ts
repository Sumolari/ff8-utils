import data from '@/data/draw-points.json';
import type { SpellName } from '@/models/spell';
import { nextPoint } from './story';

const PERIODS = data as unknown as Partial<
  Record<SpellName, [from: number, until?: number][]>
>;

/** A draw point gives the spell between the story point and the next one. */
export const hasDrawPoint = (spell: SpellName, story: number) =>
  PERIODS[spell]?.some(
    ([from, until = Infinity]) => from < nextPoint(story) && until > story,
  ) ?? false;
