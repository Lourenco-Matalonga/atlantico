/** What stands between the lens and the surfer: the wave itself, the thrown lip and the splash it makes. */
import type { WaveParams } from './types';
import { lipThrow, sampleLip, splashHeight, splashOut, waveCrestZ, waveHeight } from './waveMath';

export interface Point {
  x: number;
  y: number;
  z: number;
}

/** Less lip than this is only a feathering crest, metres. */
const SHEET = 1.2;

/** Which side of the falling sheet a point is on: 1 above or outside it, -1 under it, 0 where nothing has been thrown. */
export function sideOfLip(p: WaveParams, { x, y, z }: Point): -1 | 0 | 1 {
  if (lipThrow(p, x) < 0.03) return 0;
  const crest = waveCrestZ(x);
  const reach = crest - sampleLip(p, x, 1).z;
  if (reach < SHEET || z >= crest) return 0;
  const over = (crest - z) / reach;
  // Beyond the tip the curtain has not come down yet, or has landed: either way that is the outside.
  return over >= 1 || y > sampleLip(p, x, over).y ? 1 : -1;
}

/** Metres of air between a point and the lip sheet under it: negative beneath the sheet, `null` where there is none. */
export function overLip(p: WaveParams, { x, y, z }: Point): number | null {
  const crest = waveCrestZ(x);
  const reach = crest - sampleLip(p, x, 1).z;
  return reach < SHEET || z >= crest || crest - z >= reach ? null : y - sampleLip(p, x, (crest - z) / reach).y;
}

/** Height of the splash standing on the water here, metres. */
export function splashAt(p: WaveParams, x: number, z: number): number {
  if (lipThrow(p, x) < 0.86) return 0;
  const d = waveCrestZ(x) - z;
  const near = splashOut(p, x, -1);
  const far = splashOut(p, x, 1);
  if (d <= near || d >= far) return 0;
  // Out is not linear in `v`, but it never turns back.
  let lo = -1;
  let hi = 1;
  for (let i = 0; i < 8; i += 1) {
    const v = (lo + hi) / 2;
    if (splashOut(p, x, v) < d) lo = v;
    else hi = v;
  }
  return splashHeight(p, x, (lo + hi) / 2);
}

/**
 * Metres by which the line from the lens to the surfer clears the water, or below zero if something is
 * in the way: the water, the splash, or the lip.
 */
export function clearance(p: WaveParams, lens: Point, surfer: Point, steps = 16): number {
  let least = Infinity;
  let last = sideOfLip(p, surfer);
  const at = { x: 0, y: 0, z: 0 };
  for (let i = 1; i <= steps; i += 1) {
    // Closest together where the lip is: near the surfer.
    const f = (i / steps) ** 1.6;
    at.x = surfer.x + (lens.x - surfer.x) * f;
    at.y = surfer.y + (lens.y - surfer.y) * f;
    at.z = surfer.z + (lens.z - surfer.z) * f;
    least = Math.min(least, at.y - waveHeight(p, at.x, at.z) - splashAt(p, at.x, at.z));
    const side = sideOfLip(p, at);
    if (side !== 0 && last !== 0 && side !== last) return Math.min(least, -1);
    last = side;
  }
  return least;
}
