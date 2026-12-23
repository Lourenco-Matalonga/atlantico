/** The way to a job, as marks along the road: where they lie does not depend on where the player is, so they never crawl. */
import { bearingBetween, metersBetween, travel } from './geoPhysics';
import type { LngLat } from './types';

export interface TrailMark {
  at: LngLat;
  bearingDeg: number;
  /** Metres to it along the way. */
  aheadM: number;
}

export const MARK_EVERY_M = 11;
const FIRST_M = 9;
const LAST_M = 125;

/**
 * Marks every few metres along a route, counted back from its end.
 * @param here where the player is, somewhere near the start of the route
 */
export function trailAlong(route: readonly LngLat[] | null, here: LngLat): TrailMark[] {
  if (!route || route.length === 0) return [];
  // What is already behind the player is dropped: the way starts at the point of it nearest to them.
  const { rest } = remainder(route, here);
  const lengths = rest.map((point, i) => (i === 0 ? 0 : metersBetween(rest[i - 1]!, point)));
  const total = lengths.reduce((sum, m) => sum + m, 0);
  const marks: TrailMark[] = [];
  let [leg, walked] = [1, 0];
  for (let fromEnd = Math.floor((total - FIRST_M) / MARK_EVERY_M); fromEnd >= 1; fromEnd -= 1) {
    const aheadM = total - fromEnd * MARK_EVERY_M;
    if (aheadM > LAST_M) break;
    while (leg < rest.length - 1 && walked + lengths[leg]! < aheadM) {
      walked += lengths[leg]!;
      leg += 1;
    }
    const [a, b] = [rest[leg - 1]!, rest[leg]!];
    const bearingDeg = bearingBetween(a, b);
    marks.push({ at: travel(a, bearingDeg, aheadM - walked), bearingDeg, aheadM });
  }
  return marks;
}

/** The part of a route that still lies ahead, starting at the point of it nearest to someone. */
export function remainder(route: readonly LngLat[], here: LngLat): { rest: LngLat[]; offM: number } {
  let best = { i: 0, at: route[0]!, offM: metersBetween(route[0]!, here) };
  for (let i = 1; i < route.length; i += 1) {
    const [a, b] = [route[i - 1]!, route[i]!];
    const length = metersBetween(a, b);
    if (length < 0.01) continue;
    const bearing = bearingBetween(a, b);
    const t = Math.max(0, Math.min(length, metersBetween(a, here) * Math.cos(((bearingBetween(a, here) - bearing) * Math.PI) / 180)));
    const at = travel(a, bearing, t);
    const offM = metersBetween(at, here);
    if (offM < best.offM) best = { i, at, offM };
  }
  return { rest: [best.at, ...route.slice(best.i)], offM: best.offM };
}
