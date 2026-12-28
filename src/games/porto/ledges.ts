/**
 * Lanes that run along the face of a cliff, on a shelf the terrain data never saw.
 *
 * The radar blurs a cliff over everything at its foot, and the cure for that — nothing near the river may stand higher
 * than a quay — flattens the shelf such a lane was built on. What is left is a lane along the bottom of a wall and then
 * straight up it. Worse, these lanes follow the contour, and so does the seam between two tiles of the map: where a
 * street runs beside a seam it is left on the bare ground, so that both tiles agree about it, and nothing ever levels it.
 *
 * Here each such lane is given the heights it has along its own line. They are a fact about the place, the same whichever
 * tile asks, so the lane is held to them like the end of a street is held to a bridge — and only the lane: the ground under
 * every other street, a kerb's width away, is what it was.
 */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from './geoPhysics';

export interface Ledge {
  name: string;
  /** The lane's own line, end to end, with the height it has at each point. */
  line: readonly (readonly [lng: number, lat: number, levelM: number])[];
  /** At each end the shelf comes in over this length, so the streets it joins stay where they are. */
  taperM: number;
}

/**
 * Rua de Sobre-o-Douro: from Rua da Restauração round the brow above the Alfândega and down to the steps of Monchique.
 * The bare data has it climb sixteen metres in twenty-six, up the same cliff Rua da Restauração climbs a kerb's width to
 * the north. Its own line is nowhere steeper than one in six.
 */
export const SOBRE_O_DOURO: Ledge = {
  name: 'Rua de Sobre-o-Douro',
  line: [
    [-8.626129, 41.145396, 8.7],
    [-8.626124, 41.145348, 8.4],
    [-8.626032, 41.145299, 8.0],
    [-8.625281, 41.145251, 13.0],
    [-8.624847, 41.14536, 18.0],
    [-8.624359, 41.145445, 24.5],
    [-8.624257, 41.145432, 25.5],
    [-8.624074, 41.145327, 26.0],
    [-8.623956, 41.145162, 24.5],
    [-8.623543, 41.144903, 21.3],
    [-8.623484, 41.144843, 20.6],
  ],
  taperM: 24,
};

export const LEDGES: readonly Ledge[] = [SOBRE_O_DOURO];

/** A point of a street this near a ledge's line is on it. Metres. */
export const ON_LEDGE_M = 2.5;

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** How long a ledge's line is. Metres. */
export function ledgeLength({ line }: Ledge): number {
  let total = 0;
  for (let i = 1; i < line.length; i += 1) total += Math.hypot((line[i]![0] - line[i - 1]![0]) * METERS_PER_DEG_LNG, (line[i]![1] - line[i - 1]![1]) * METERS_PER_DEG_LAT);
  return total;
}

/** The nearest point of a ledge's line to a place: how far off it is, how far along, and the lane's height there. */
export function nearestOnLedge({ line }: Ledge, lng: number, lat: number): { offM: number; alongM: number; levelM: number } {
  let best = { offM: Infinity, alongM: 0, levelM: line[0]![2] };
  let travelled = 0;
  for (let i = 1; i < line.length; i += 1) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const [dx, dy] = [(b[0] - a[0]) * METERS_PER_DEG_LNG, (b[1] - a[1]) * METERS_PER_DEG_LAT];
    const [px, py] = [(lng - a[0]) * METERS_PER_DEG_LNG, (lat - a[1]) * METERS_PER_DEG_LAT];
    const length = Math.hypot(dx, dy);
    const t = length > 0 ? Math.min(1, Math.max(0, (px * dx + py * dy) / (length * length))) : 0;
    const offM = Math.hypot(px - dx * t, py - dy * t);
    if (offM < best.offM) best = { offM, alongM: travelled + length * t, levelM: a[2] + (b[2] - a[2]) * t };
    travelled += length;
  }
  return best;
}

const LENGTHS = LEDGES.map(ledgeLength);
/** Nothing outside these is on any ledge: a quick way out for the rest of the city. Degrees. */
const BOXES = LEDGES.map(({ line }) => {
  const [lngs, lats] = [line.map(([lng]) => lng), line.map(([, lat]) => lat)];
  return [Math.min(...lngs) - ON_LEDGE_M / METERS_PER_DEG_LNG, Math.max(...lngs) + ON_LEDGE_M / METERS_PER_DEG_LNG, Math.min(...lats) - ON_LEDGE_M / METERS_PER_DEG_LAT, Math.max(...lats) + ON_LEDGE_M / METERS_PER_DEG_LAT] as const;
});

/**
 * The height a point of a street must keep because it lies on a ledge, and how firmly: fully along the lane, less and
 * less towards its ends. Null anywhere else.
 */
export function ledgePin(lng: number, lat: number): { levelM: number; hold: number } | null {
  for (let i = 0; i < LEDGES.length; i += 1) {
    const [west, east, south, north] = BOXES[i]!;
    if (lng < west || lng > east || lat < south || lat > north) continue;
    const ledge = LEDGES[i]!;
    const { offM, alongM, levelM } = nearestOnLedge(ledge, lng, lat);
    if (offM > ON_LEDGE_M) continue;
    const hold = smooth(alongM / ledge.taperM) * smooth((LENGTHS[i]! - alongM) / ledge.taperM);
    if (hold > 0.01) return { levelM, hold };
  }
  return null;
}
