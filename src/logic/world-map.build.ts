// See integrations/build-time.ts.
import { COLUMNS, regions } from './world-map';
import { REGIONS } from './zones';

const TINTS = 6;
/** Regions that touch have different tints. */
export const REGION_TINTS: Record<number, number> = (() => {
  const tints = new Map<number, number>();
  for (const { id, cells } of REGIONS) {
    const near = new Set(
      cells.flatMap((cell) =>
        [-1, 0, 1].flatMap((row) =>
          [-1, 0, 1].map((column) =>
            tints.get(regions.get(cell + row * COLUMNS + column)?.id ?? -1),
          ),
        ),
      ),
    );
    const used = [...tints.values()];
    const uses = (tint: number) =>
      used.filter((other) => other === tint).length;
    const free = Array.from({ length: TINTS }, (_, tint) => tint)
      .filter((tint) => !near.has(tint))
      .sort((a, b) => uses(a) - uses(b));
    tints.set(id, free[0] ?? 0);
  }
  return Object.fromEntries(tints);
})();
