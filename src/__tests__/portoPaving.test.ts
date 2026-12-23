import { describe, expect, it } from 'vitest';
import type { LocalStreet, Point } from '../games/porto/localTile';
import { StreetField } from '../games/porto/streetSurface';

const CELLS = 128;
const SIDE_M = 153.6;
const street = (points: Point[], halfM: number, cobbled: boolean): LocalStreet => ({ points, kind: 'minor', halfM, sidewalkM: 1.5, oneway: false, cobbled });

/** An asphalt avenue along x, and a cobbled lane that runs into it at a shallow angle. */
function merge(order: readonly [number, number] = [0, 1]) {
  const field = new StreetField(CELLS, { x0: 0, z0: 0, x1: SIDE_M, z1: SIDE_M });
  const streets = [street([[0, 76], [SIDE_M, 76]], 5, false), street([[0, 40], [140, 76]], 3, true)];
  for (const id of order) field.addStreet(streets[id]!, id);
  field.pave();
  return field;
}

/** Where, going down a column of the grid, a field crosses a level. */
function crossing(values: ArrayLike<number>, i: number, level: number, fromM: number, toM: number, step: number): number | null {
  for (let j = Math.ceil(fromM / step); (j + 1) * step <= toM; j += 1) {
    const [a, b] = [values[j * (CELLS + 1) + i]! - level, values[(j + 1) * (CELLS + 1) + i]! - level];
    if (a !== b && a < 0 !== b < 0) return (j + a / (a - b)) * step;
  }
  return null;
}

describe('where a cobbled lane runs into an asphalt street', () => {
  it('cuts the setts off along the kerb line, not in steps', () => {
    for (const field of [merge(), merge([1, 0])]) {
      const seams: number[] = [];
      // Where the lane overlaps the avenue but still reaches out past its kerb.
      for (let i = 92; i <= 104; i += 1) {
        const seam = crossing(field.cobbled, i, 0.5, 69, 76, field.stepZ);
        if (seam !== null) seams.push(seam);
      }
      expect(seams.length).toBeGreaterThan(10);
      for (const seam of seams) expect(Math.abs(seam - 71)).toBeLessThan(0.15);
    }
  });

  it('leaves no slivers of pavement between the two', () => {
    const field = merge();
    for (let i = 0; i <= CELLS; i += 1) {
      const x = i * field.stepX;
      const lane = 40 + (x * 36) / 140;
      const gapM = 71 - (lane + 3 * Math.hypot(1, 36 / 140));
      if (gapM > 2.7 || gapM < 0 || x > 130) continue;
      for (let j = Math.ceil(lane / field.stepZ); j * field.stepZ < 76; j += 1) expect(field.road[j * (CELLS + 1) + i]!).toBeLessThan(0.05);
    }
  });

  it('keeps a real pavement between streets that are further apart', () => {
    const field = merge();
    const i = 40;
    const lane = 40 + (i * field.stepX * 36) / 140;
    const middle = Math.round((lane + 3 + 71) / 2 / field.stepZ);
    expect(field.road[middle * (CELLS + 1) + i]!).toBeGreaterThan(1.5);
  });
});
